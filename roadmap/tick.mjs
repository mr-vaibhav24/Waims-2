// Mark roadmap sub-tasks done (or undo), record WHO did it, and record Claude's QC verification.
// Usage:
//   node roadmap/tick.mjs P0-T01-S1 P0-T01-S2 --by antigravity     mark done by an agent (claude | antigravity | owner | <name>)
//   node roadmap/tick.mjs --undo P0-T01-S2                          mark not done
//   node roadmap/tick.mjs --verify P0-T02                           Claude QC passed for a ticket (merged + verified)
//   node roadmap/tick.mjs --unverify P0-T02                         remove QC pass
//   node roadmap/tick.mjs --list P0-T01                             show sub-task status of a ticket
// Agent default: env WAIMS_AGENT, else "unknown". Writes .status/roadmap/progress/<TICKET>.json on the `status` branch
// and syncs it right away, so every machine sees the same progress (no commit on your code branch needed). Records look like { "P0-T02-S1": { "at": "...", "by": "antigravity" }, "P0-T02:qc": { ... } }.
import { readFile, readdir } from 'node:fs/promises';
import { readAll, apply, migrateLegacy } from './progress-store.mjs';
import { ensureWorktree, syncOnce } from './status-sync.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SUB_RE = /^P\d+-T\d+[a-z]?(-S\d+|-all)$/;
const TICKET_RE = /^P\d+-T\d+[a-z]?$/;
const AGENT_RE = /^[a-z][a-z0-9-]{1,30}$/;
const args = process.argv.slice(2);
const flag = f => args.includes(f);
const opt = f => { const i = args.indexOf(f); return i !== -1 ? args[i + 1] : undefined; };

await ensureWorktree();
const read = readAll;
const moved = await migrateLegacy();
if (moved) console.log(`Moved ${moved} old local progress records into roadmap/progress/ (commit them).`);
const rec = v => (typeof v === 'string' ? { at: v, by: 'unknown' } : v || {});

// Load roadmap data (meta first, then phase files in numeric order) to validate ids
async function loadRoadmap() {
  const ctx = { window: { ROADMAP: { meta: {}, lanes: [], phases: [] } } }; vm.createContext(ctx);
  const files = (await readdir(path.join(ROOT, 'data'))).filter(f => f.endsWith('.js'));
  const order = f => (f === 'meta.js' ? -1 : f === 'phases-later.js' ? 99 : Number((f.match(/phase(\d+)/) || [])[1] ?? 50));
  for (const f of files.sort((a, b) => order(a) - order(b))) {
    vm.runInContext((await readFile(path.join(ROOT, 'data', f), 'utf8')).replace(/^window\.RM_sub =/m, 'window.RM_sub = RM_sub ='), ctx);
  }
  const subs = new Set(), tickets = new Set();
  ctx.window.ROADMAP.phases.forEach(p => (p.tickets || []).forEach(t => { tickets.add(t.id); (t.subtickets?.length ? t.subtickets : [{ id: t.id + '-all' }]).forEach(s => subs.add(s.id)); }));
  return { subs, tickets };
}

const ids = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--by');
const by = (opt('--by') || process.env.WAIMS_AGENT || 'unknown').toLowerCase();
if (!AGENT_RE.test(by)) { console.error(`Invalid --by "${by}" (use claude, antigravity, owner or a short lowercase name)`); process.exit(1); }

if (flag('--list')) {
  const ticket = opt('--list'); const state = await read();
  const done = Object.keys(state).filter(k => k.startsWith(ticket + '-')).sort();
  const qc = state[ticket + ':qc'];
  console.log(done.length ? `${ticket} done sub-tasks:\n  ${done.map(k => { const r = rec(state[k]); return `${k}  by ${r.by}  (${r.at})`; }).join('\n  ')}` : `${ticket}: no sub-tasks marked done yet`);
  console.log(qc ? `QC: passed by ${rec(qc).by} at ${rec(qc).at}` : 'QC: not verified yet');
  process.exit(0);
}

const { subs, tickets } = await loadRoadmap();

if (flag('--verify') || flag('--unverify')) {
  const list = ids.length ? ids : [opt('--verify') || opt('--unverify')];
  const bad = list.filter(t => !TICKET_RE.test(t) || !tickets.has(t));
  if (bad.length) { console.error(`Unknown ticket id(s): ${bad.join(', ')}`); process.exit(1); }
  await apply(Object.fromEntries(list.map(t => [t + ':qc', flag('--unverify') ? null : { at: new Date().toISOString(), by: by === 'unknown' ? 'claude' : by }])));
  console.log(`${flag('--unverify') ? 'QC removed' : 'QC passed'}: ${list.join(', ')}`);
  console.log(`status sync: ${await syncOnce()}`);
  process.exit(0);
}

if (!ids.length) { console.error('Usage: node roadmap/tick.mjs [--undo] <SUBTASK-ID> [...] --by <agent>   e.g. P0-T01-S1 --by antigravity'); process.exit(1); }
const bad = ids.filter(id => !SUB_RE.test(id));
if (bad.length) { console.error(`Invalid id(s): ${bad.join(', ')}  (expected like P0-T01-S1)`); process.exit(1); }
const unknown = ids.filter(id => !subs.has(id));
if (unknown.length) { console.error(`Unknown sub-task id(s): ${unknown.join(', ')}. Check the ticket on the roadmap.`); process.exit(1); }

await apply(Object.fromEntries(ids.map(id => [id, flag('--undo') ? null : { at: new Date().toISOString(), by }])));
console.log(`${flag('--undo') ? 'Unmarked' : `Marked done by ${by}`}: ${ids.join(', ')}.`);
console.log(`status sync: ${await syncOnce()} (shared with the team through the status branch)`);
