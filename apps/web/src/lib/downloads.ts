import { defaultDownloadsPrintStore, defaultStudioDraftStore } from '@waims/db';
import { getSessionUser } from './session';
import { getStudioAccess } from '../components/studio/guard';

/*
 * P2-T26b glue. Registers an author's studio draft with the downloads/print store (chapters, owner,
 * free or paid) so the download switch, reader menu and print check work for that book.
 * TODO(Antigravity): register published books from the publish pipeline the same way.
 */
export function registerDraft(draftId: string, owner: { id: string; name: string }): boolean {
  const d = defaultStudioDraftStore.getForOwner(draftId, owner.id);
  if (!d) return false;
  const prev = defaultDownloadsPrintStore.getBook(draftId);
  const meta = (d.meta ?? {}) as Record<string, unknown>;
  defaultDownloadsPrintStore.registerBook({
    bookId: draftId, ownerId: owner.id, title: d.title || 'Untitled', authorName: owner.name, isbn: prev?.isbn ?? null,
    isPaid: meta.pricing === 'paid', allowDownload: prev?.allowDownload ?? false,
    buyerOrdersByUserId: prev?.buyerOrdersByUserId ?? {}, memberUserIds: prev?.memberUserIds ?? [],
    chapters: d.chapters.map((c, i) => ({ id: c.id, title: c.title, html: c.html, order: i + 1 })),
  });
  return true;
}

/** The person downloading: the signed-in user, or the dev-preview author on a machine without login. */
export async function downloader(): Promise<{ id: string; email: string; name: string; role: string } | null> {
  const s = await getSessionUser();
  if (s) return { id: s.id, email: s.email, name: s.name ?? 'Reader', role: String(s.role) };
  if (process.env.NODE_ENV === 'production') return null;
  const a = await getStudioAccess().catch(() => null);
  return a?.devPreview ? { id: a.user.id, email: 'dev-preview@localhost', name: a.user.name, role: String(a.user.role) } : null;
}
