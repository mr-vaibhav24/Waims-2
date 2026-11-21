import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

/*
 * P0-T12 roadmap data (local mode). Reads the same sources as the roadmap prototype:
 * roadmap/data/*.js (tickets) and the progress records on the `status` branch (.status/roadmap/progress)
 * or roadmap/progress. GitHub-backed mode (P0-T11) can replace `loadRoadmap` later with the same shape.
 * Read-only; the data files are our own repo files, run in an isolated vm context with no Node globals.
 */
export interface RmSub { id: string; title: string; done: { at: string; by: string } | null }
export interface RmTicket {
  id: string; title: string; priority: 'P0' | 'P1' | 'P2'; lane: string; assignee: string; estimateHours: number;
  dependsOn: string[]; branch?: string; goal?: string; scope: string[]; steps: string[]; acceptance: string[]; testing: string[]; security: string[];
  phaseId: string; subs: RmSub[]; done: number; total: number; pct: number;
  status: 'pending' | 'progress' | 'done'; ready: boolean; blockedBy: string[]; qc: { at: string; by: string } | null;
}
export interface RmPhase { id: string; name: string; goal: string; tickets: RmTicket[]; done: number; total: number; pct: number; hours: number; hoursDone: number }
export interface Roadmap { phases: RmPhase[]; tickets: RmTicket[]; meta: { version?: string; updated?: string }; lanes: Array<{ id: string; name: string }>; source: string; progressAt: string | null }

const repoRoot = () => {
  for (const c of [process.cwd(), path.join(process.cwd(), '..'), path.join(process.cwd(), '..', '..')]) if (existsSync(path.join(c, 'roadmap', 'data'))) return c;
  return null;
};
const arr = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);

export async function loadRoadmap(): Promise<Roadmap | null> {
  const root = repoRoot();
  if (!root) return null;
  const dataDir = path.join(root, 'roadmap', 'data');
  const files = (await readdir(dataDir)).filter((f) => /^(meta|phase\d+)\.js$/.test(f)).sort((a, b) => (a === 'meta.js' ? -1 : b === 'meta.js' ? 1 : a.localeCompare(b, 'en', { numeric: true })));
  // Like a browser: `window` is the global object, so `window.RM_sub = ...` defines a global RM_sub.
  const sandbox: Record<string, unknown> = { ROADMAP: { meta: {}, lanes: [], phases: [] } };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  for (const f of files) vm.runInContext(await readFile(path.join(dataDir, f), 'utf8'), ctx, { filename: f, timeout: 1000 });
  const R = sandbox.ROADMAP as { meta: Record<string, unknown>; lanes: Array<{ id: string; name: string }>; phases: Array<Record<string, unknown>> };

  // Progress records: { "P1-T05-S1": { at, by }, "P1-T05:qc": { at, by } }
  const progDir = existsSync(path.join(root, '.status', '.git')) ? path.join(root, '.status', 'roadmap', 'progress') : path.join(root, 'roadmap', 'progress');
  const state: Record<string, { at: string; by: string }> = {};
  let progressAt: string | null = null;
  if (existsSync(progDir)) {
    for (const f of (await readdir(progDir)).filter((x) => /^P\d+-T\d+[a-z]?\.json$/.test(x))) {
      try {
        const j = JSON.parse(await readFile(path.join(progDir, f), 'utf8')) as Record<string, { at?: string; by?: string } | string>;
        for (const [k, v] of Object.entries(j)) {
          const rec = typeof v === 'string' ? { at: v, by: 'unknown' } : { at: String(v?.at ?? ''), by: String(v?.by ?? 'unknown') };
          state[k] = rec;
          if (!progressAt || rec.at > progressAt) progressAt = rec.at;
        }
      } catch { /* skip a broken file */ }
    }
  }

  const tickets: RmTicket[] = [];
  const phases: RmPhase[] = R.phases.map((p) => {
    const pts = (Array.isArray(p.tickets) ? p.tickets : []) as Array<Record<string, unknown>>;
    const list = pts.map((t) => {
      const id = String(t.id);
      const rawSubs = (Array.isArray(t.subtickets) && t.subtickets.length ? t.subtickets : [{ id: `${id}-all`, title: 'Complete this ticket' }]) as Array<{ id: string; title: string }>;
      const subs = rawSubs.map((s) => ({ id: String(s.id), title: String(s.title), done: state[String(s.id)] ?? null }));
      const done = subs.filter((s) => s.done).length;
      const tk: RmTicket = {
        id, title: String(t.title ?? id), priority: (['P0', 'P1', 'P2'].includes(String(t.priority)) ? t.priority : 'P2') as RmTicket['priority'],
        lane: String(t.lane ?? ''), assignee: String(t.assignee ?? ''), estimateHours: Number(t.estimateHours) || 0,
        dependsOn: arr(t.dependsOn), branch: t.branch ? String(t.branch) : undefined, goal: t.goal ? String(t.goal) : undefined,
        scope: arr(t.scope), steps: arr(t.steps), acceptance: arr(t.acceptance), testing: arr(t.testing), security: arr(t.security),
        phaseId: String(p.id), subs, done, total: subs.length, pct: Math.round((done / subs.length) * 100),
        status: done === 0 ? 'pending' : done === subs.length ? 'done' : 'progress', ready: false, blockedBy: [], qc: state[`${id}:qc`] ?? null,
      };
      tickets.push(tk);
      return tk;
    });
    const done = list.reduce((s, t) => s + t.done, 0), total = list.reduce((s, t) => s + t.total, 0);
    const hours = list.reduce((s, t) => s + t.estimateHours, 0), hoursDone = Math.round(list.reduce((s, t) => s + (t.estimateHours * t.done) / t.total, 0));
    return { id: String(p.id), name: String(p.name ?? p.id), goal: String(p.goal ?? ''), tickets: list, done, total, pct: total ? Math.round((done / total) * 100) : 0, hours, hoursDone };
  });

  const byId = new Map(tickets.map((t) => [t.id, t]));
  for (const t of tickets) {
    t.blockedBy = t.dependsOn.filter((d) => byId.has(d) && byId.get(d)!.status !== 'done');
    t.ready = t.status !== 'done' && t.blockedBy.length === 0;
  }
  return { phases, tickets, meta: { version: R.meta.version as string | undefined, updated: R.meta.updated as string | undefined }, lanes: R.lanes ?? [], source: 'local files', progressAt };
}
