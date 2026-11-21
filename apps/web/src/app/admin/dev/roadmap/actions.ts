'use server';

import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { revalidatePath } from 'next/cache';
import { can } from '@waims/types';
import { getPanelAccess } from '../../../../components/panel/guard';

/*
 * P0-T12-S3: tick sub-tasks / record QC from the roadmap page. Runs the team's own `roadmap/tick.mjs`
 * (validates ids against the roadmap, writes the progress record, syncs the status branch), so the page and
 * the CLI behave identically. Super Admin only; local mode only (production uses GitHub sync, P0-T11).
 * No shell: fixed script path + validated arguments via execFile.
 */
const run = promisify(execFile);
const SUB_RE = /^P\d+-T\d+[a-z]?(-S\d+|-all)$/;
const TICKET_RE = /^P\d+-T\d+[a-z]?$/;

async function guard(): Promise<{ ok: true; root: string } | { ok: false; error: string }> {
  const a = await getPanelAccess();
  if (a.redirectTo || !can({ id: a.user.id, role: a.user.role }, 'admin.roles.manage')) return { ok: false, error: 'Not allowed.' };
  if (process.env.NODE_ENV === 'production') return { ok: false, error: 'Ticking from the page needs GitHub sync on the live site.' };
  const root = [process.cwd(), path.join(process.cwd(), '..', '..')].find((c) => existsSync(path.join(c, 'roadmap', 'tick.mjs')));
  return root ? { ok: true, root } : { ok: false, error: 'Roadmap tools not found on this server.' };
}

async function tick(root: string, args: string[]) {
  await run(process.execPath, [path.join(root, 'roadmap', 'tick.mjs'), ...args], { cwd: root, timeout: 60_000, windowsHide: true });
  revalidatePath('/admin/dev/roadmap');
}

export async function setSubtaskDone(subId: string, done: boolean): Promise<{ ok: boolean; error?: string }> {
  if (!SUB_RE.test(subId)) return { ok: false, error: 'Unknown sub-task.' };
  const g = await guard();
  if (!g.ok) return g;
  try {
    await tick(g.root, done ? [subId, '--by', 'owner'] : ['--undo', subId]);
    return { ok: true };
  } catch { return { ok: false, error: 'Could not save. Please try again.' }; }
}

export async function setQcVerified(ticketId: string, verified: boolean): Promise<{ ok: boolean; error?: string }> {
  if (!TICKET_RE.test(ticketId)) return { ok: false, error: 'Unknown ticket.' };
  const g = await guard();
  if (!g.ok) return g;
  try {
    await tick(g.root, [verified ? '--verify' : '--unverify', ticketId]);
    return { ok: true };
  } catch { return { ok: false, error: 'Could not save. Please try again.' }; }
}
