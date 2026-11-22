'use server';

import { redirect } from 'next/navigation';
import { defaultStudioDraftStore, seedDemoBooksForAuthor, type StudioDraftError } from '@waims/db';
import { SaveStudioDraftRequestSchema } from '@waims/types';
import { getStudioAccess } from '../../components/studio/guard';

/*
 * Server sync for studio drafts (Queue v6 #6 store). Owner-only through the store; HTML sanitised and
 * size-limited by the store; optimistic `version` check rejects stale saves. Generic results only.
 */
export interface ServerDraft { id: string; title: string; chapters: { id: string; title: string; html: string }[]; font?: string; ink?: string; meta?: Record<string, unknown>; version: number; updatedAt: string }
export type SaveResult = { ok: true; version: number; updatedAt: string } | { ok: false; code: 'CONFLICT'; serverVersion: number } | { ok: false; code: 'ERROR' };

async function owner() {
  const a = await getStudioAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  return a.user.id;
}
const strip = (d: { id: string; title: string; chapters: ServerDraft['chapters']; font?: string; ink?: string; meta?: Record<string, unknown>; version: number; updatedAt: string }): ServerDraft =>
  ({ id: d.id, title: d.title, chapters: d.chapters, font: d.font, ink: d.ink, meta: d.meta, version: d.version, updatedAt: d.updatedAt });

export async function getDraftAction(id: string): Promise<ServerDraft | null> {
  const a = await getStudioAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  const ownerId = a.user.id;
  let d = defaultStudioDraftStore.getForOwner(String(id), ownerId);
  if (!d) {
    seedDemoBooksForAuthor(ownerId, a.user.name || 'Prisha Jain');
    d = defaultStudioDraftStore.getForOwner(String(id), ownerId);
  }
  return d ? strip(d) : null;
}

export async function listDraftsAction(): Promise<ServerDraft[]> {
  const a = await getStudioAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  const ownerId = a.user.id;
  let list = defaultStudioDraftStore.listByOwner(ownerId);
  if (list.length < 4) {
    seedDemoBooksForAuthor(ownerId, a.user.name || 'Prisha Jain');
    list = defaultStudioDraftStore.listByOwner(ownerId);
  }
  return list.map(strip);
}

export async function saveDraftAction(input: { id: string; version: number; title: string; chapters: ServerDraft['chapters']; font?: string; ink?: string; meta?: Record<string, unknown> }): Promise<SaveResult> {
  const ownerId = await owner();
  const body = SaveStudioDraftRequestSchema.safeParse({ title: input.title, chapters: input.chapters, font: input.font, ink: input.ink, meta: input.meta, version: input.version });
  if (!body.success) return { ok: false, code: 'ERROR' };
  try {
    const saved = defaultStudioDraftStore.upsertForOwner(String(input.id), ownerId, body.data);
    return { ok: true, version: saved.version, updatedAt: saved.updatedAt };
  } catch (e) {
    // Check the code, not instanceof: Next.js dev can load the db package twice (different class identity)
    const err = e as Partial<StudioDraftError>;
    if (err?.code === 'VERSION_CONFLICT') return { ok: false, code: 'CONFLICT', serverVersion: err.currentVersion ?? 0 };
    return { ok: false, code: 'ERROR' };
  }
}
