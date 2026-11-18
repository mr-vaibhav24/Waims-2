'use client';

import { draftStore, type Draft } from './book-editor';
import { getDraftAction, listDraftsAction, saveDraftAction, type ServerDraft } from '../../app/studio/drafts-actions';

/*
 * Local-first draft sync. Every change is saved in this browser at once (works offline) and then
 * sent to the server. On open, the newer copy wins. A save made from an older copy is rejected by the
 * server (version check) and reported as a conflict so the author decides.
 */
export type SyncDraft = Draft & { version?: number; dirty?: boolean; meta?: Record<string, unknown> };
export type SyncStatus = 'saved' | 'saving' | 'local' | 'conflict';

const fromServer = (s: ServerDraft): SyncDraft => ({
  id: s.id, title: s.title, chapters: s.chapters, updatedAt: s.updatedAt, version: s.version, dirty: false,
  font: s.font as Draft['font'], ink: s.ink as Draft['ink'], meta: s.meta,
});

/** Load the best copy: server if it is newer than an unsynced-free local copy, else local. */
export async function pullDraft(id: string): Promise<SyncDraft | null> {
  const local = draftStore.load(id) as SyncDraft | null;
  let server: ServerDraft | null = null;
  try { server = await getDraftAction(id); } catch { /* offline: use local */ }
  if (server && (!local || (!local.dirty && server.version !== local.version) || server.updatedAt > local.updatedAt)) {
    const d = fromServer(server);
    draftStore.save(d);
    return d;
  }
  return local;
}

/** Send a local draft to the server. Updates the local copy's version on success. */
export async function pushDraft(d: SyncDraft): Promise<{ status: SyncStatus; serverVersion?: number }> {
  try {
    const r = await saveDraftAction({ id: d.id, version: d.version ?? 0, title: d.title, chapters: d.chapters, font: d.font, ink: d.ink, meta: d.meta });
    if (r.ok) {
      const latest = (draftStore.load(d.id) as SyncDraft | null) ?? d;
      draftStore.save({ ...latest, version: r.version, dirty: latest.updatedAt > d.updatedAt } as SyncDraft);
      return { status: 'saved' };
    }
    if (r.code === 'CONFLICT') return { status: 'conflict', serverVersion: r.serverVersion };
    return { status: 'local' };
  } catch {
    return { status: 'local' };
  }
}

/** All drafts for the list: server copies merged with local-only ones (newest first). */
export async function listAllDrafts(): Promise<SyncDraft[]> {
  const byId = new Map<string, SyncDraft>();
  for (const d of draftStore.list() as SyncDraft[]) byId.set(d.id, d);
  try {
    for (const s of await listDraftsAction()) {
      const l = byId.get(s.id);
      if (!l || s.updatedAt > l.updatedAt) byId.set(s.id, fromServer(s));
    }
  } catch { /* offline */ }
  return [...byId.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
