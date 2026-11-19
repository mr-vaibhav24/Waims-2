// Auto-sync of shared team status (agents.bridge.md + roadmap progress) through the `status` branch.
//
// The status branch is separate from `main`: it holds only agents.bridge.md and roadmap/progress/*.json,
// so status updates never need a code review and never touch code. This script keeps a git worktree of
// that branch at <repo>/.status (ignored on main) and, every minute: commits local changes, pulls
// everyone else's, and pushes.
//
// Usage:
//   node roadmap/status-sync.mjs           run forever (every 60 s); the roadmap server starts this for you
//   node roadmap/status-sync.mjs --once    sync one time and exit (agents can run this after editing)
// Env: WAIMS_AGENT=<claude|antigravity|prisha|...> names the commit; STATUS_SYNC_SECONDS changes the interval.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const STATUS_DIR = path.join(REPO, '.status');
const BRANCH = 'status';
const AGENT = /^[a-z][a-z0-9-]{1,30}$/.test(process.env.WAIMS_AGENT || '') ? process.env.WAIMS_AGENT : 'unknown';
const INTERVAL = Math.max(20, Number(process.env.STATUS_SYNC_SECONDS) || 60) * 1000;

const git = (args, cwd = STATUS_DIR) =>
  new Promise(resolve => execFile('git', args, { cwd, windowsHide: true, maxBuffer: 10 * 1024 * 1024 },
    (err, stdout, stderr) => resolve({ ok: !err, out: String(stdout || '').trim(), err: String(stderr || '').trim() })));

// nosemgrep: unsafe-formatstring -- dev-only log helper; the first argument is a fixed template
const log = (...a) => console.log(`[status-sync ${new Date().toLocaleTimeString()}]`, ...a);

/** Create the .status worktree on first run. */
export async function ensureWorktree() {
  if (existsSync(path.join(STATUS_DIR, '.git'))) return true;
  const fetched = await git(['fetch', 'origin', BRANCH], REPO);
  if (!fetched.ok) { log('cannot fetch the status branch:', fetched.err.split('\n')[0]); return false; }
  const hasLocal = (await git(['rev-parse', '--verify', '--quiet', `refs/heads/${BRANCH}`], REPO)).ok;
  const add = hasLocal
    ? await git(['worktree', 'add', STATUS_DIR, BRANCH], REPO)
    : await git(['worktree', 'add', '--track', '-b', BRANCH, STATUS_DIR, `origin/${BRANCH}`], REPO);
  if (!add.ok) { log('cannot create .status worktree:', add.err.split('\n')[0]); return false; }
  log('created .status (shared bridge + progress)');
  return true;
}

/** Resolve conflicting progress files by merging both sides (newest record per id wins). */
async function resolveJsonConflicts() {
  const { out } = await git(['diff', '--name-only', '--diff-filter=U']);
  const files = out.split('\n').filter(Boolean);
  for (const f of files) {
    if (!f.endsWith('.json')) return false;
    const side = async n => { const r = await git(['show', `:${n}:${f}`]); try { return r.ok ? JSON.parse(r.out) : {}; } catch { return {}; } };
    const [ours, theirs] = [await side(2), await side(3)];
    const merged = { ...theirs };
    for (const [k, v] of Object.entries(ours)) {
      if (!merged[k] || String(v?.at || '') >= String(merged[k]?.at || '')) merged[k] = v;
    }
    const sorted = Object.fromEntries(Object.keys(merged).sort().map(k => [k, merged[k]]));
    await writeFile(path.join(STATUS_DIR, f), JSON.stringify(sorted, null, 2) + '\n');
    await git(['add', f]);
  }
  return (await git(['commit', '--no-edit', '-m', `chore(status): merge progress from ${AGENT}`])).ok;
}

/** One sync cycle: commit local changes, pull, push. Returns a short summary. */
export async function syncOnce() {
  if (!(await ensureWorktree())) return 'skipped';
  await git(['add', '-A']);
  const dirty = !(await git(['diff', '--cached', '--quiet'])).ok;
  if (dirty) await git(['commit', '-q', '-m', `chore(status): update from ${AGENT}`]);

  const before = (await git(['rev-parse', 'HEAD'])).out;
  const pull = await git(['pull', '--no-rebase', '--no-edit', 'origin', BRANCH]);
  if (!pull.ok) {
    if (!(await resolveJsonConflicts())) {
      await git(['merge', '--abort']);
      log('pull conflict that needs a person; local changes kept. Details:', pull.err.split('\n')[0]);
      return 'conflict';
    }
  }
  const after = (await git(['rev-parse', 'HEAD'])).out;
  const ahead = (await git(['rev-list', '--count', `origin/${BRANCH}..HEAD`])).out;
  if (ahead !== '0') {
    const push = await git(['push', '-q', 'origin', BRANCH]);
    if (!push.ok) { log('push failed, will retry next cycle:', push.err.split('\n')[0]); return 'push-failed'; }
  }
  const got = before !== after;
  if (dirty || got) log(`${dirty ? 'sent local updates' : ''}${dirty && got ? ', ' : ''}${got ? 'received team updates' : ''}`);
  return dirty || got ? 'changed' : 'up-to-date';
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const once = process.argv.includes('--once');
  const r = await syncOnce();
  if (once) { console.log(`status sync: ${r}`); process.exit(r === 'conflict' || r === 'skipped' ? 1 : 0); }
  log(`running every ${INTERVAL / 1000}s (Ctrl+C to stop)`);
  setInterval(() => { syncOnce().catch(e => log('error:', e.message)); }, INTERVAL);
}
