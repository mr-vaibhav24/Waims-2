import { defaultPaginationEngine } from '@waims/db';
import { RenderRequestSchema, sanitizeHtml } from '@waims/types';

/* Shared pagination for the flip-book (P2-T10 engine). Server only. HTML is sanitised in and out. */
export interface ReaderPage { n: number; label: string; header: string; html: string; chapterStart: boolean; chapterTitle: string | null }
export interface ReaderResult { ok: boolean; pages: ReaderPage[]; toc: { title: string; page: number }[] }

export async function paginate(input: { id: string; title: string; author: string; chapters: { id: string; title: string; html: string }[] }): Promise<ReaderResult> {
  const req = RenderRequestSchema.safeParse({
    bookId: input.id, bookTitle: input.title || 'Untitled', bookAuthor: input.author || 'Author', templateId: 'academic-monograph',
    chapters: input.chapters.map((c) => ({ id: c.id, title: c.title || 'Untitled chapter', html: sanitizeHtml(c.html || '<p></p>') })),
  });
  if (!req.success) return { ok: false, pages: [], toc: [] };
  try {
    const { manifest } = await defaultPaginationEngine.renderBook(req.data);
    const pages = manifest.pages.map((p) => ({ n: p.pageNumber, label: p.displayPage, header: p.runningHeader, html: sanitizeHtml(p.htmlContent), chapterStart: p.isChapterStart, chapterTitle: p.chapterTitle }));
    const toc = Object.entries(manifest.chapterMap).map(([cid, r]) => ({ title: input.chapters.find((c) => c.id === cid)?.title || 'Chapter', page: r.startPage }));
    return { ok: true, pages, toc };
  } catch {
    return { ok: false, pages: [], toc: [] };
  }
}
