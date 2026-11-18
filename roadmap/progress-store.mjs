// Shared roadmap progress. Lives on the `status` branch (worktree at <repo>/.status, auto-synced every minute by
// roadmap/status-sync.mjs), so every machine sees the same status without touching `main`.
// Layout: .status/roadmap/progress/<TICKET-ID>.json, e.g. roadmap/progress/P2-T10.json
//   { "P2-T10-S1": { "at": "...", "by": "antigravity" }, "P2-T10:qc": { "at": "...", "by": "claude" } }
// One file per ticket: each ticket has one owner, so two developers rarely edit the same file.
import { readFile, writeFile, mkdir, rename, readdir, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const STATUS_PROGRESS = path.join(ROOT, '..', '.status', 'roadmap', 'progress');
/** .status worktree when present (normal case), else a local fallback folder. */
export const progressDir = () => (existsSync(path.join(ROOT, '..', '.status', '.git')) ? STATUS_PROGRESS : path.join(ROOT, 'progress'));
const TICKET_OF = /^(P\d+-T\d+)/;
const FILE_RE = /^P\d+-T\d+[a-z]?\.json$/;

const fileFor = id => {
  const m = TICKET_OF.exec(id);
  if (!m) throw new Error(`Not a roadmap id: ${id}`);
  return path.join(progressDir(), `${m[1]}.json`);
};
const readJson = async f => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return {}; } };
const sorted = obj => Object.fromEntries(Object.keys(obj).sort().map(k => [k, obj[k]]));

/** All progress records from every ticket file, merged into one object. */
export async function readAll() {
  let files = [];
  const dir = progressDir();
  try { files = (await readdir(dir)).filter(f => FILE_RE.test(f)); } catch { return {}; }
  const all = {};
  for (const f of files) Object.assign(all, await readJson(path.join(dir, f)));
  return all;
}

/** Apply changes: { id: record } sets, { id: null } removes. Writes only the ticket files touched. */
export async function apply(changes) {
  const byFile = new Map();
  for (const [id, rec] of Object.entries(changes)) {
    const f = fileFor(id);
    if (!byFile.has(f)) byFile.set(f, []);
    byFile.get(f).push([id, rec]);
  }
  await mkdir(progressDir(), { recursive: true });
  for (const [f, list] of byFile) {
    const data = await readJson(f);
    for (const [id, rec] of list) { if (rec) data[id] = rec; else delete data[id]; }
    if (!Object.keys(data).length) { await unlink(f).catch(() => {}); continue; }
    await writeFile(f + '.tmp', JSON.stringify(sorted(data), null, 2) + '\n');
    await rename(f + '.tmp', f);
  }
}

/**
 * One-time move of the old per-machine file (roadmap/state/progress.json) into the shared folder.
 * Shared records win; only ids missing from the shared folder are added. The old file is renamed
 * to progress.migrated.json so it is not merged twice.
 */
export async function migrateLegacy() {
  const legacy = path.join(ROOT, 'state', 'progress.json');
  const old = await readJson(legacy);
  const ids = Object.keys(old).filter(k => TICKET_OF.test(k));
  if (!ids.length) return 0;
  const current = await readAll();
  const changes = {};
  for (const id of ids) {
    if (current[id]) continue;
    const v = old[id];
    changes[id] = typeof v === 'string' ? { at: v, by: 'unknown' } : v;
  }
  if (Object.keys(changes).length) await apply(changes);
  await rename(legacy, path.join(ROOT, 'state', 'progress.migrated.json')).catch(() => {});
  return Object.keys(changes).length;
}
