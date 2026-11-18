import { describe, it, expect } from 'vitest';
import {
  PostgresBooksRepository,
  type BooksPersistenceDriver,
  type PersistentBookRow,
  type PersistentChapterRow
} from './books-repository';

class SimulatedBooksDriver implements BooksPersistenceDriver {
  public books = new Map<string, PersistentBookRow>();
  public chapters = new Map<string, PersistentChapterRow>();

  public async insertBook(row: Omit<PersistentBookRow, 'createdAt' | 'updatedAt'>) {
    const now = new Date();
    const created: PersistentBookRow = { ...row, createdAt: now, updatedAt: now };
    this.books.set(created.id, created);
    return { ...created };
  }
  public async findBookById(id: string) {
    const b = this.books.get(id);
    return b ? { ...b } : null;
  }
  public async findBookBySlug(slug: string) {
    for (const b of this.books.values()) if (b.slug === slug) return { ...b };
    return null;
  }
  public async listBooks() {
    return Array.from(this.books.values());
  }
  public async updateBook(
    id: string,
    patch: Partial<Pick<PersistentBookRow, 'title' | 'subtitle' | 'description' | 'status' | 'currentPages' | 'capacityPages'>>
  ) {
    const b = this.books.get(id);
    if (!b) return null;
    const updated = { ...b, ...patch, updatedAt: new Date() };
    this.books.set(id, updated);
    return { ...updated };
  }
  public async insertChapter(row: Omit<PersistentChapterRow, 'createdAt' | 'updatedAt'>) {
    const now = new Date();
    const created: PersistentChapterRow = { ...row, createdAt: now, updatedAt: now };
    this.chapters.set(created.id, created);
    return { ...created };
  }
  public async listChaptersByBook(bookId: string) {
    return Array.from(this.chapters.values()).filter((c) => c.bookId === bookId);
  }
  public async updateChapterContent(
    chapterId: string,
    patch: Partial<Pick<PersistentChapterRow, 'title' | 'contentJson' | 'contentHtml' | 'wordCount' | 'pageCount' | 'status'>>
  ) {
    const c = this.chapters.get(chapterId);
    if (!c) return null;
    const updated = { ...c, ...patch, updatedAt: new Date() };
    this.chapters.set(chapterId, updated);
    return { ...updated };
  }
}

describe('PostgresBooksRepository (Queue v5 Item 3 — Books & Blank Books Persistence)', () => {
  it('persists books, chapters, page capacity, and enforces 404 on private drafts across restarts', async () => {
    const db = new SimulatedBooksDriver();
    const repo = new PostgresBooksRepository(db);

    const authorA = { id: 'author-a', role: 'author' as const };
    const authorB = { id: 'author-b', role: 'author' as const };
    const admin = { id: 'admin-1', role: 'admin' as const };

    const book = await repo.createBook(authorA, {
      title: 'Solar Grid Policy',
      slug: 'solar-grid-policy',
      capacityPages: 50
    });

    // Private draft returns 404 to public & other authors
    await expect(repo.getBook(null, book.id)).rejects.toMatchObject({ statusCode: 404 });
    await expect(repo.getBook(authorB, book.id)).rejects.toMatchObject({ statusCode: 404 });

    // Add chapter & enforce page capacity
    const added = await repo.addChapter(authorA, book.id, { title: 'Chapter 1', pageCount: 30 });
    expect(added.book.currentPages).toBe(30);
    await expect(repo.addChapter(authorA, book.id, { title: 'Too Big', pageCount: 25 })).rejects.toMatchObject({
      statusCode: 409,
      code: 'CAPACITY_EXCEEDED'
    });

    // Author cannot self-publish (admin only)
    await expect(repo.updateStatus(authorA, book.id, 'published')).rejects.toMatchObject({ statusCode: 403 });
    await repo.updateStatus(admin, book.id, 'published');

    // Survives restart & now publicly readable
    const restarted = new PostgresBooksRepository(db);
    const publicBook = await restarted.getBook(null, book.id);
    expect(publicBook.status).toBe('published');
    expect(publicBook.currentPages).toBe(30);
  });
});
