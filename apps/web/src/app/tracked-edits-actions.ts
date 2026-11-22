'use server';

import { redirect } from 'next/navigation';
import { defaultEditLogStore } from '@waims/db';
import type { DiffChunk } from '@waims/types';
import { getPanelAccess } from '../components/panel/guard';
import { getStudioAccess } from '../components/studio/guard';
import { docId, ensureContext, loadTracked, safeId, type Scope, type TrackedState } from '../lib/tracked-edits';
export type { Scope, TrackedState } from '../lib/tracked-edits';

/*
 * P2-T23 tracked edits (UI over the P2-T23b edit log). Editors suggest changes on the submitted
 * manuscript; the author accepts or rejects each one (or all); everyone sees the trail and can
 * compare versions word by word. Access rules live in the store (404 for outsiders).
 */
async function actor(scope: Scope) {
  const a = scope === 'panel' ? await getPanelAccess() : await getStudioAccess();
  if ('redirectTo' in a && a.redirectTo) redirect(a.redirectTo);
  return { id: a.user.id, name: a.user.name ?? 'User', role: String(a.user.role) };
}

export async function loadTrackedAction(scope: Scope, submissionId: string): Promise<TrackedState | null> {
  return loadTracked(await actor(scope), submissionId);
}

export async function suggestAction(scope: Scope, submissionId: string, input: { start: number; end: number; original: string; replacement: string; reason: string }): Promise<{ ok: boolean; error?: string }> {
  const me = await actor(scope);
  const ticketId = safeId(submissionId) ? ensureContext(submissionId) : null;
  if (!ticketId) return { ok: false, error: 'This manuscript is not available.' };
  const replacement = String(input.replacement ?? '').slice(0, 20000);
  const original = String(input.original ?? '').slice(0, 20000);
  if (!original && !replacement) return { ok: false, error: 'Select some text or type a change.' };
  const kind = !original ? 'insert' : !replacement ? 'delete' : 'replace';
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  try {
    await defaultEditLogStore.createSuggestion(ticketId, {
      documentId: docId(submissionId), kind, rangeStart: Math.max(0, input.start | 0), rangeEnd: Math.max(0, input.end | 0),
      originalText: original, suggestedHtml: replacement ? `<p>${esc(replacement)}</p>` : '', reason: String(input.reason ?? '').trim().slice(0, 1000) || undefined,
    }, me);
    return { ok: true };
  } catch { return { ok: false, error: 'Could not save the suggestion. Please try again.' }; }
}

export async function decideAction(scope: Scope, submissionId: string, suggestionId: string | 'all', decision: 'accept' | 'reject', note?: string): Promise<{ ok: boolean; error?: string }> {
  const me = await actor(scope);
  const ticketId = safeId(submissionId) ? ensureContext(submissionId) : null;
  if (!ticketId || (suggestionId !== 'all' && !safeId(suggestionId))) return { ok: false, error: 'Not found.' };
  const n = note?.trim().slice(0, 1000) || undefined;
  try {
    if (suggestionId === 'all') await defaultEditLogStore.decideAllSuggestions(ticketId, { decision, note: n }, me);
    else await defaultEditLogStore.decideSuggestion(ticketId, suggestionId, { decision, note: n }, me);
    return { ok: true };
  } catch (e) {
    const code = (e as { code?: string }).code;
    return { ok: false, error: code === 'FORBIDDEN' || code === 'NOT_AUTHOR' ? 'Only the author, reviewer, or administrator can accept or reject changes.' : code === 'ALREADY_DECIDED' ? 'This change was already decided.' : 'Could not update. Please try again.' };
  }
}

export async function commentAction(scope: Scope, submissionId: string, body: string, suggestionId?: string): Promise<{ ok: boolean; error?: string }> {
  const me = await actor(scope);
  const ticketId = safeId(submissionId) ? ensureContext(submissionId) : null;
  const text = String(body ?? '').trim().slice(0, 5000);
  if (!ticketId || !text) return { ok: false, error: 'Write a message first.' };
  const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  try {
    await defaultEditLogStore.addTrailEntry(ticketId, { type: suggestionId && me.role === 'author' ? 'counter_suggestion' : 'comment', bodyHtml: `<p>${esc}</p>`, suggestionId: suggestionId && safeId(suggestionId) ? suggestionId : undefined }, me);
    return { ok: true };
  } catch { return { ok: false, error: 'Could not post. Please try again.' }; }
}

export async function diffAction(scope: Scope, submissionId: string, from: number, to: number): Promise<{ chunks: DiffChunk[]; additionsCount: number; deletionsCount: number } | null> {
  const me = await actor(scope);
  const ticketId = safeId(submissionId) ? ensureContext(submissionId) : null;
  if (!ticketId) return null;
  try {
    const d = defaultEditLogStore.diffVersions(ticketId, from | 0, to | 0, me);
    return { chunks: d.chunks, additionsCount: d.additionsCount, deletionsCount: d.deletionsCount };
  } catch { return null; }
}
