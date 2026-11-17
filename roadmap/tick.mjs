// Mark roadmap sub-tasks done (or undo) from the command line — for AI agents and developers.
// Usage:  node roadmap/tick.mjs P0-T01-S1 P0-T01-S2          (mark done)
//         node roadmap/tick.mjs --undo P0-T01-S2             (mark not done)
//         node roadmap/tick.mjs --list P0-T01                (show sub-task status of a ticket)
// Writes roadmap/state/progress.json (the same file the localhost roadmap page uses).
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(ROOT, 'state', 'progress.json');
const ID_RE = /^P\d+-T\d+(-S\d+|-all)$/;
const args = process.argv.slice(2);
const undo = args.includes('--undo');
const listIdx = args.indexOf('--list');

const read = async () => { try { return JSON.parse(await readFile(FILE, 'utf8')); } catch { return {}; } };

if (listIdx !== -1) {
  const ticket = args[listIdx + 1];
  const state = await read();
  const done = Object.keys(state).filter(k => k.startsWith(ticket + '-')).sort();
  console.log(done.length ? `${ticket} done sub-tasks:\n  ${done.map(k => `${k}  (${state[k]})`).join('\n  ')}` : `${ticket}: no sub-tasks marked done yet`);
  process.exit(0);
}

const ids = args.filter(a => !a.startsWith('--'));
if (!ids.length) { console.error('Usage: node roadmap/tick.mjs [--undo] <SUBTASK-ID> [...]   e.g. P0-T01-S1'); process.exit(1); }
const bad = ids.filter(id => !ID_RE.test(id));
if (bad.length) { console.error(`Invalid id(s): ${bad.join(', ')}  (expected like P0-T01-S1)`); process.exit(1); }

// only accept sub-task ids that exist in the roadmap data
const ctx = { window: { ROADMAP: { meta: {}, lanes: [], phases: [] } } }; ctx.RM_sub = undefined; vm.createContext(ctx);
for (const f of ['meta.js', 'phase0.js', 'phase1.js', 'phase2.js', 'phases-later.js']) {
  vm.runInContext((await readFile(path.join(ROOT, 'data', f), 'utf8')).replace(/^window.RM_sub =/m, 'window.RM_sub = RM_sub ='), ctx);
}
const known = new Set(); ctx.window.ROADMAP.phases.forEach(p => (p.tickets || []).forEach(t => (t.subtickets && t.subtickets.length ? t.subtickets : [{ id: t.id + '-all' }]).forEach(s => known.add(s.id))));
const unknown = ids.filter(id => !known.has(id));
if (unknown.length) { console.error(`Unknown sub-task id(s): ${unknown.join(', ')}. Check the ticket on the roadmap.`); process.exit(1); }

const state = await read();
for (const id of ids) { if (undo) delete state[id]; else state[id] = new Date().toISOString(); }
await mkdir(path.dirname(FILE), { recursive: true });
await writeFile(FILE + '.tmp', JSON.stringify(state, null, 2));
await rename(FILE + '.tmp', FILE);
console.log(`${undo ? 'Unmarked' : 'Marked done'}: ${ids.join(', ')}. Refresh the roadmap page to see progress.`);
