import { defaultDocumentHistoryStore, defaultEditLogStore, defaultEditorialDeskEngine, defaultEditorialStore } from '@waims/db';
import type { EditSuggestionRecord, TicketTrailEntry } from '@waims/types';

/* Server-only helpers for P2-T23 tracked edits (shared by the page loaders and the server actions). */
export type Scope = 'panel' | 'studio';
export interface TrackedState {
  ok: boolean;
  ticketId: string;
  text: string;
  version: number;
  versions: { version: number; title: string; createdAt: string }[];
  suggestions: EditSuggestionRecord[];
  trail: TicketTrailEntry[];
}
type Actor = { id: string; name: string; role: string };

export const docId = (submissionId: string) => `submission:${submissionId}`;
export const safeId = (s: string) => /^[A-Za-z0-9_:-]{1,100}$/.test(s);

/** Registers the ticket with the edit log (idempotent) and seeds version 1 with the locked text. */
export function ensureContext(submissionId: string) {
  const sub = defaultEditorialStore.getSubmission(submissionId);
  if (!sub) return null;
  const ticket = defaultEditorialDeskEngine
    .listTicketsForActor({ id: 'system', role: 'super_admin' })
    .find((t) => t.submissionId === submissionId);
  const ticketId = ticket?.id ?? `sub-${submissionId}`;
  const editors = new Set<string>();
  if (ticket) {
    if (ticket.assignedEditorId) editors.add(ticket.assignedEditorId);
    for (const h of ticket.history) { if (h.toEditorId) editors.add(h.toEditorId); }
  }
  if (sub.assignedReviewerId) editors.add(sub.assignedReviewerId);
  defaultEditLogStore.registerTicketContext({ ticketId, documentId: docId(submissionId), authorId: sub.authorId, assignedEditorIds: [...editors] });
  defaultDocumentHistoryStore.getOrCreateDocument(docId(submissionId), 'chapter', sub.title, sub.lockedContentText ?? '', { id: sub.authorId, name: 'Author', role: 'author' });
  return ticketId;
}

export function loadTracked(me: Actor, submissionId: string): TrackedState | null {
  if (!safeId(submissionId)) return null;
  const ticketId = ensureContext(submissionId);
  if (!ticketId) return null;
  try {
    const suggestions = defaultEditLogStore.listSuggestions(ticketId, me);
    const trail = defaultEditLogStore.listTrail(ticketId, me);
    const doc = defaultDocumentHistoryStore.getDocumentIfExists(docId(submissionId));
    const snaps = defaultDocumentHistoryStore.listSnapshots(docId(submissionId));
    const latest = [...snaps].sort((a, b) => b.version - a.version)[0];
    const versions = snaps
      .map((s) => ({ version: s.version, title: s.title ?? `Version ${s.version}`, createdAt: s.createdAt }))
      .sort((a, b) => b.version - a.version);
    return { ok: true, ticketId, text: latest?.contentText ?? doc?.contentText ?? '', version: versions[0]?.version ?? 1, versions, suggestions, trail };
  } catch (e) { console.error('[tracked-edits] load failed', (e as { code?: string }).code ?? e); return null; }
}

