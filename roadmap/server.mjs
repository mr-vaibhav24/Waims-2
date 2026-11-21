// WAIMS 2.0 roadmap: local dev server (zero dependencies).
// Run:  node server.mjs   →  http://localhost:4321/admin/dev/roadmap
// Saves progress + suggestions into ./state/*.json so Claude and the team can read them.
import http from 'node:http';
import { readAll, apply, migrateLegacy } from './progress-store.mjs';
import { ensureWorktree, syncOnce, STATUS_DIR } from './status-sync.mjs';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { existsSync, watch } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DESIGN_ROOT = path.resolve(ROOT, '..', 'design-system');
const STATE_DIR = path.join(ROOT, 'state');
await ensureWorktree();
const movedOnStart = await migrateLegacy();
if (movedOnStart) console.log(`Moved ${movedOnStart} old local progress records into roadmap/progress/ (commit them).`);
const SUGGESTIONS = path.join(STATE_DIR, 'suggestions.json');
const PORT = Number(process.env.PORT) || 4321;
const HOST = '127.0.0.1'; // local only, never exposed to the network

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
const ID_RE = /^P\d+-T\d+(-S\d+|-all|:qc)$/;
const AGENT_RE = /^[a-z][a-z0-9-]{1,30}$/;

async function readJson(file, fallback) {
  try { return JSON.parse(await readFile(file, 'utf8')); } catch { return fallback; }
}
async function writeJson(file, data) {
  await mkdir(STATE_DIR, { recursive: true });
  const tmp = file + '.tmp';
  await writeFile(tmp, JSON.stringify(data, null, 2));
  await rename(tmp, file); // atomic replace
}
function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req, limit = 20_000) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(new Error('bad json')); } });
    req.on('error', reject);
  });
}

// ---- Live reload: watch dev files and push changes to open pages (Server-Sent Events) ----
const DOCS_ROOT = path.resolve(ROOT, '..', 'docs');
const clients = new Set();
const pending = new Map();
function broadcast(kind, file) {
  const msg = `event: change\ndata: ${JSON.stringify({ kind, file })}\n\n`;
  for (const res of clients) res.write(msg);
}
function queue(kind, file) { // debounce bursts of fs events (editors write several times)
  clearTimeout(pending.get(kind)?.t);
  pending.set(kind, { t: setTimeout(() => { pending.delete(kind); broadcast(kind, file); }, 150) });
}
function watchDir(dir, label) {
  if (!existsSync(dir)) return;
  try {
    watch(dir, { recursive: true }, (_evt, name) => {
      if (!name) return;
      const f = String(name).replace(/\\/g, '/');
      if (/(^|\/)(node_modules|\.git)\//.test(f) || f.endsWith('.tmp') || f.endsWith('~')) return;
      const kind = (f === 'state' || f.startsWith('state/') || /(^|\/)progress(\/|$)/.test(f) || f === 'agents.bridge.md') ? 'state' : f.endsWith('.css') ? 'css' : 'reload';
      queue(kind, `${label}/${f}`);
    });
  } catch (e) { console.warn(`live reload: cannot watch ${dir}: ${e.message}`); }
}
watchDir(ROOT, 'roadmap');
watchDir(DESIGN_ROOT, 'design-system');
watchDir(DOCS_ROOT, 'docs');
watchDir(STATUS_DIR, 'status');
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 25_000).unref();

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const p = decodeURIComponent(url.pathname).replace(/^\/admin\/dev\/api\//, '/api/');

    if (p === '/api/live' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write('retry: 1000\n\n');
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }

    // ---- API ----
    if (p === '/api/state' && req.method === 'GET') {
      return send(res, 200, { done: await readAll(), suggestions: await readJson(SUGGESTIONS, []) });
    }
    if (p === '/api/progress' && req.method === 'POST') {
      const { id, done, by } = await readBody(req);
      if (typeof id !== 'string' || !ID_RE.test(id)) return send(res, 400, { error: 'invalid id' });
      const who = typeof by === 'string' && AGENT_RE.test(by) ? by : 'owner';
      await apply({ [id]: done ? { at: new Date().toISOString(), by: who } : null });
      return send(res, 200, { ok: true });
    }
    if (p === '/api/progress/import' && req.method === 'POST') {
      const body = await readBody(req, 500_000);
      const incoming = body && typeof body.done === 'object' ? body.done : {};
      const changes = {};
      for (const [k, v] of Object.entries(incoming)) {
        if (!ID_RE.test(k)) continue;
        if (typeof v === 'string') changes[k] = { at: v, by: 'unknown' };
        else if (v && typeof v.at === 'string') changes[k] = { at: v.at.slice(0, 40), by: AGENT_RE.test(String(v.by)) ? v.by : 'unknown' };
      }
      await apply(changes);
      return send(res, 200, { ok: true });
    }
    if (p === '/api/suggestions' && req.method === 'POST') {
      const { target, text } = await readBody(req);
      if (typeof text !== 'string' || !text.trim() || text.length > 5000) return send(res, 400, { error: 'invalid text' });
      const list = await readJson(SUGGESTIONS, []);
      list.push({ at: new Date().toISOString(), target: String(target || 'general').slice(0, 40), text: text.trim(), status: 'new' });
      await writeJson(SUGGESTIONS, list);
      return send(res, 200, { ok: true });
    }
    if (p.startsWith('/api/')) return send(res, 404, { error: 'not found' });

    // ---- Static files ----
    if (p === '/' || p === '/admin/dev/roadmap') { res.writeHead(302, { Location: '/admin/dev/roadmap/' }); return res.end(); }
    if (p === '/admin/dev/design') { res.writeHead(302, { Location: '/admin/dev/design/' }); return res.end(); }
    let base = ROOT, file = p;
    if (p.startsWith('/admin/dev/design/')) {           // design system (../design-system)
      base = DESIGN_ROOT; file = p.replace('/admin/dev/design', '');
      if (file === '/') file = '/index.html';
    } else {
      if (p === '/admin/dev/roadmap/') file = '/roadmap.html';
      else if (p.startsWith('/admin/dev/roadmap/')) file = p.replace('/admin/dev/roadmap', '');
    }
    const full = path.normalize(path.join(base, file));
    if (!full.startsWith(base) || full.includes(`${path.sep}state${path.sep}`) || !existsSync(full)) return send(res, 404, 'Not found', 'text/plain');
    return send(res, 200, await readFile(full), TYPES[path.extname(full)] || 'application/octet-stream');
  } catch (e) {
    return send(res, 500, { error: 'server error' });
  }
});

// Shared status (bridge + progress) syncs with the team every minute while this server runs.
if (process.env.NO_STATUS_SYNC !== '1') {
  const every = Math.max(20, Number(process.env.STATUS_SYNC_SECONDS) || 60) * 1000;
  syncOnce().catch(() => {});
  setInterval(() => syncOnce().catch(e => console.warn('status sync:', e.message)), every);
}

server.listen(PORT, HOST, () => {
  console.log(`WAIMS roadmap:       http://localhost:${PORT}/admin/dev/roadmap/`);
  console.log(`Team status:         .status/agents.bridge.md (auto-synced every minute)`);
  console.log(`WAIMS design system: http://localhost:${PORT}/admin/dev/design/`);
});
