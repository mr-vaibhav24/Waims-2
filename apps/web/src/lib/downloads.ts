import { defaultDownloadsPrintStore, defaultPageDataService, defaultStudioDraftStore } from '@waims/db';
import { getSessionUser } from './session';
import { getStudioAccess } from '../components/studio/guard';

/*
 * P2-T26b glue. Registers an author's studio draft with the downloads/print store (chapters, owner,
 * free or paid) so the download switch, reader menu and print check work for that book.
 */
export function registerDraft(draftId: string, owner: { id: string; name: string }): boolean {
  const d = defaultStudioDraftStore.getForOwner(draftId, owner.id);
  if (!d) return false;
  const prev = defaultDownloadsPrintStore.getBook(draftId);
  const meta = (d.meta ?? {}) as Record<string, unknown>;
  defaultDownloadsPrintStore.registerBook({
    bookId: draftId,
    slug: (meta.slug as string) || undefined,
    ownerId: owner.id,
    title: d.title || 'Untitled',
    authorName: owner.name,
    isbn: prev?.isbn ?? null,
    isPaid: meta.pricing === 'paid',
    allowDownload: prev?.allowDownload ?? false,
    buyerOrdersByUserId: prev?.buyerOrdersByUserId ?? {},
    memberUserIds: prev?.memberUserIds ?? [],
    chapters: d.chapters.map((c, i) => ({ id: c.id, title: c.title, html: c.html, order: i + 1 })),
  });
  return true;
}

/**
 * Registers a published book from the catalog or publish pipeline in defaultDownloadsPrintStore.
 * Keyed by both book ID and slug so the public reader page (/books/[slug] and /read/[slug])
 * can download without failure.
 */
export function registerPublishedBook(book: {
  id: string;
  slug?: string;
  ownerId?: string;
  title: string;
  authorName?: string;
  isbn?: string | null;
  isPaid?: boolean;
  allowDownload?: boolean;
  buyerOrdersByUserId?: Record<string, string>;
  memberUserIds?: string[];
  chapters?: Array<{ id: string; title: string; html?: string; contentHtml?: string; order?: number }>;
}): boolean {
  defaultDownloadsPrintStore.registerPublishedBook({
    id: book.id,
    slug: book.slug,
    ownerId: book.ownerId ?? 'system',
    title: book.title || 'Untitled',
    authorName: book.authorName ?? 'WAIMS Author',
    isbn: book.isbn ?? null,
    isPaid: book.isPaid ?? true, // fail closed when unknown
    allowDownload: book.allowDownload ?? false,
    buyerOrdersByUserId: book.buyerOrdersByUserId ?? {},
    memberUserIds: book.memberUserIds ?? [],
    chapters: (book.chapters ?? []).map((c, i) => ({
      id: c.id,
      title: c.title,
      html: c.html || c.contentHtml || '',
      order: c.order ?? i + 1,
    })),
  });
  return true;
}

/**
 * Ensures a book (by id or slug) is registered in defaultDownloadsPrintStore.
 * If not already in the store, attempts to lazily load and register from the published catalog.
 */
export async function ensureBookRegisteredForDownload(bookIdOrSlug: string): Promise<boolean> {
  if (defaultDownloadsPrintStore.getBook(bookIdOrSlug)) {
    return true;
  }
  try {
    const detail = await defaultPageDataService.getCatalogBySlug(bookIdOrSlug);
    if (!detail || !detail.item) return false;
    registerPublishedBook({
      id: detail.item.id,
      slug: detail.item.slug,
      ownerId: detail.item.authors[0]?.id ?? 'author-1',
      title: detail.item.title,
      authorName: detail.item.authors[0]?.name ?? 'Author',
      isbn: detail.item.isbn,
      // QC (Claude): the catalogue carries no price or author download choice, so never guess.
      // Fail closed: treat as paid with downloads OFF. The publish pipeline (R2) registers real choices.
      isPaid: true,
      allowDownload: false,
      chapters: detail.chapters.map((c) => ({
        id: c.id,
        title: c.title,
        html: `<p>${c.abstract || c.title}</p>`,
        order: c.chapterNumber,
      })),
    });
    return true;
  } catch {
    return false;
  }
}

/** The person downloading: the signed-in user, or the dev-preview author on a machine without login. */
export async function downloader(): Promise<{ id: string; email: string; name: string; role: string } | null> {
  const s = await getSessionUser();
  if (s) return { id: s.id, email: s.email, name: s.name ?? 'Reader', role: String(s.role) };
  if (process.env.NODE_ENV === 'production') return null;
  const a = await getStudioAccess().catch(() => null);
  return a?.devPreview ? { id: a.user.id, email: 'dev-preview@localhost', name: a.user.name, role: String(a.user.role) } : null;
}
