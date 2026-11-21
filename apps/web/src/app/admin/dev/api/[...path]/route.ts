import { execFile } from 'node:child_process';
import { existsSync, watch, type FSWatcher } from 'node:fs';
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { NextResponse, type NextRequest } from 'next/server';
import { devRoadmapGuard, NO_STORE, repoRoot } from '../../../../../lib/dev-roadmap';

/*
 * The roadmap page's API (same contract as roadmap/server.mjs), under /admin/dev/api/:
 *   GET  state        → { done, suggestions }
 *   POST progress     → { id, done }  (sub-task or "<ticket>:qc"), written via roadmap/tick.mjs (validates ids, syncs status branch)
 *   POST suggestions  → { target, text }
 *   GET  live         → Server-Sent Events when roadmap/design/progress files change (live reload)
 * Super Admin + local only (see devRoadmapGuard).
 */
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const run = promisify(execFile);
const SUB_RE = /^P\d+-T\d+[a-z]?(-S\d+|-all)$/;
const QC_RE = /^(P\d+-T\d+[a-z]?):qc$/;
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

const progressDir = (root: string) => (existsSync(path.join(root, '.status', '.git')) ? path.join(root, '.status', 'roadmap', 'progress') : path.join(root, 'roadmap', 'progress'));
const suggestionsFile = (root: string) => path.join(root, 'roadmap', 'state', 'suggestions.json');

async function readState(root: string) {
  const done: Record<string, unknown> = {};
  const dir = progressDir(root);
  if (existsSync(dir)) {
    for (const f of (await readdir(dir)).filter((x) => /^P\d+-T\d+[a-z]?\.json$/.test(x))) {
      try { Object.assign(done, JSON.parse(await readFile(path.join(dir, f), 'utf8'))); } catch { /* skip broken file */ }
    }
  }
  let suggestions: unknown[] = [];
  try { suggestions = JSON.parse(await readFile(suggestionsFile(root), 'utf8')); } catch { /* none yet */ }
  return { done, suggestions };
}

/* Throttled status-branch sync (at most once a minute, in the background), replacing roadmap/server.mjs's timer. */
const g = globalThis as unknown as { __waimsRoadmapSyncAt?: number; __waimsRoadmapSyncing?: boolean };
function teamSync(root: string) {
  const now = Date.now();
  if (g.__waimsRoadmapSyncing || now - (g.__waimsRoadmapSyncAt ?? 0) < 60_000) return;
  g.__waimsRoadmapSyncing = true; g.__waimsRoadmapSyncAt = now;
  const mod = pathToFileURL(path.join(root, 'roadmap', 'status-sync.mjs')).href;
  run(process.execPath, ['--input-type=module', '-e', `const m = await import(${JSON.stringify(mod)}); await m.ensureWorktree(); await m.syncOnce();`], { cwd: root, timeout: 60_000, windowsHide: true })
    .catch(() => { /* offline or no remote: try again next minute */ })
    .finally(() => { g.__waimsRoadmapSyncing = false; });
}

async function body(req: NextRequest, limit = 20_000): Promise<Record<string, unknown> | null> {
  const text = await req.text();
  if (text.length > limit) return null;
  try { const v = JSON.parse(text || '{}'); return v && typeof v === 'object' ? v : null; } catch { return null; }
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const denied = await devRoadmapGuard();
  if (denied) return denied;
  const root = repoRoot();
  if (!root) return json({ error: 'not found' }, 404);
  const p = (await ctx.params).path.join('/');

  if (p === 'state') {
    teamSync(root); // pull the team's latest progress (what the :4321 server did every minute)
    return json(await readState(root));
  }

  if (p === 'live') {
    const enc = new TextEncoder();
    const watchers: FSWatcher[] = [];
    let ping: ReturnType<typeof setInterval> | undefined;
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const stream = new ReadableStream({
      start(controller) {
        const send = (s: string) => { try { controller.enqueue(enc.encode(s)); } catch { /* closed */ } };
        send('retry: 1000\n\n');
        const watchDir = (dir: string, label: string) => {
          if (!existsSync(dir)) return;
          try {
            watchers.push(watch(dir, { recursive: true }, (_e, name) => {
              if (!name) return;
              const f = String(name).replace(/\\/g, '/');
              if (/(^|\/)(node_modules|\.git)\//.test(f) || f.endsWith('.tmp')) return;
              const kind = label === 'status' || /(^|\/)(state|progress)(\/|$)/.test(f) ? 'state' : f.endsWith('.css') ? 'css' : 'reload';
              clearTimeout(timers.get(kind));
              timers.set(kind, setTimeout(() => send(`event: change\ndata: ${JSON.stringify({ kind, file: `${label}/${f}` })}\n\n`), 150));
            }));
          } catch { /* platform without recursive watch */ }
        };
        watchDir(path.join(root, 'roadmap'), 'roadmap');
        watchDir(path.join(root, 'design-system'), 'design-system');
        watchDir(progressDir(root), 'status');
        ping = setInterval(() => send(': ping\n\n'), 25_000);
      },
      cancel() { watchers.forEach((w) => w.close()); clearInterval(ping); timers.forEach((t) => clearTimeout(t)); },
    });
    req.signal.addEventListener('abort', () => { watchers.forEach((w) => w.close()); clearInterval(ping); });
    return new Response(stream, { headers: { ...NO_STORE, 'Content-Type': 'text/event-stream', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' } });
  }
  return json({ error: 'not found' }, 404);
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const denied = await devRoadmapGuard();
  if (denied) return denied;
  const root = repoRoot();
  if (!root) return json({ error: 'not found' }, 404);
  const p = (await ctx.params).path.join('/');
  const b = await body(req);
  if (!b) return json({ error: 'invalid body' }, 400);

  if (p === 'progress') {
    const id = typeof b.id === 'string' ? b.id : '';
    const done = b.done === true;
    const qc = QC_RE.exec(id);
    const args = qc ? [done ? '--verify' : '--unverify', qc[1]!] : SUB_RE.test(id) ? (done ? [id, '--by', 'owner'] : ['--undo', id]) : null;
    if (!args) return json({ error: 'invalid id' }, 400);
    try {
      await run(process.execPath, [path.join(root, 'roadmap', 'tick.mjs'), ...args], { cwd: root, timeout: 60_000, windowsHide: true });
      return json({ ok: true });
    } catch { return json({ error: 'could not save' }, 500); }
  }

  if (p === 'progress/import') {
    // Import a progress export ({ done: { id: { at, by } } }); only valid ids, applied through tick.mjs (grouped by agent).
    const incoming = b.done && typeof b.done === 'object' ? (b.done as Record<string, unknown>) : {};
    const bySubs = new Map<string, string[]>();
    const qcTickets: string[] = [];
    for (const [k, v] of Object.entries(incoming).slice(0, 2000)) {
      const qc = QC_RE.exec(k);
      if (qc) { qcTickets.push(qc[1]!); continue; }
      if (!SUB_RE.test(k)) continue;
      const by = v && typeof v === 'object' && /^[a-z][a-z0-9-]{1,30}$/.test(String((v as { by?: unknown }).by)) ? String((v as { by: string }).by) : 'owner';
      bySubs.set(by, [...(bySubs.get(by) ?? []), k]);
    }
    try {
      const tick = (args: string[]) => run(process.execPath, [path.join(root, 'roadmap', 'tick.mjs'), ...args], { cwd: root, timeout: 120_000, windowsHide: true });
      for (const [by, ids] of bySubs) for (let i = 0; i < ids.length; i += 100) await tick([...ids.slice(i, i + 100), '--by', by]);
      for (const t of qcTickets) await tick(['--verify', t]);
      return json({ ok: true });
    } catch { return json({ error: 'could not import' }, 500); }
  }

  if (p === 'suggestions') {
    const text = typeof b.text === 'string' ? b.text.trim() : '';
    if (!text || text.length > 5000) return json({ error: 'invalid text' }, 400);
    const file = suggestionsFile(root);
    let list: unknown[] = [];
    try { list = JSON.parse(await readFile(file, 'utf8')); } catch { /* first one */ }
    list.push({ at: new Date().toISOString(), target: String(b.target || 'general').slice(0, 40), text, status: 'new' });
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(`${file}.tmp`, JSON.stringify(list, null, 2));
    await rename(`${file}.tmp`, file);
    return json({ ok: true });
  }
  return json({ error: 'not found' }, 404);
}
