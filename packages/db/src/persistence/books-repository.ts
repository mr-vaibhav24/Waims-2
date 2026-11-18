import crypto from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { AppError, type BookStatus, type UserRole } from '@waims/types';
import { createDbClient, type DbClient } from '../index';
import { books, chapters } from '../schema/publications';

export interface PersistentBookRow {
  id: string;
  title: string;
  subtitle: string | null;
  hindiTitle: string | null;
  description: string | null;
  slug: string;
  bookType: string;
  theme: string | null;
  capacityPages: number;
  currentPages: number;
  status: BookStatus;
  language: string;
  authorId: string;
  institutionId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PersistentChapterRow {
  id: string;
  bookId: string;
  authorId: string;
  title: string;
  abstract: string | null;
  wordCount: number;
  pageCount: number;
  chapterNumber: number | null;
  status: string;
  contentJson: string | null;
  contentHtml: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BooksPersistenceDriver {
  insertBook(row: Omit<PersistentBookRow, 'createdAt' | 'updatedAt'>): Promise<PersistentBookRow>;
  findBookById(id: string): Promise<PersistentBookRow | null>;
  findBookBySlug(slug: string): Promise<PersistentBookRow | null>;
  listBooks(): Promise<PersistentBookRow[]>;
  updateBook(
    id: string,
    patch: Partial<Pick<PersistentBookRow, 'title' | 'subtitle' | 'description' | 'status' | 'currentPages' | 'capacityPages'>>
  ): Promise<PersistentBookRow | null>;
  insertChapter(row: Omit<PersistentChapterRow, 'createdAt' | 'updatedAt'>): Promise<PersistentChapterRow>;
  listChaptersByBook(bookId: string): Promise<PersistentChapterRow[]>;
  updateChapterContent(
    chapterId: string,
    patch: Partial<Pick<PersistentChapterRow, 'title' | 'contentJson' | 'contentHtml' | 'wordCount' | 'pageCount' | 'status'>>
  ): Promise<PersistentChapterRow | null>;
}

/**
 * Real PostgreSQL + Drizzle ORM driver for Books, Blank Books & Chapters (Queue v5 Item 3 Domain 4).
 */
export class DrizzleBooksPersistenceDriver implements BooksPersistenceDriver {
  constructor(private readonly db: DbClient) {}

  public async insertBook(row: Omit<PersistentBookRow, 'createdAt' | 'updatedAt'>) {
    const res = await this.db.insert(books).values(row).returning();
    return this.mapBook(res[0]!);
  }

  public async findBookById(id: string) {
    const res = await this.db.select().from(books).where(eq(books.id, id)).limit(1);
    return res[0] ? this.mapBook(res[0]) : null;
  }

  public async findBookBySlug(slug: string) {
    const res = await this.db.select().from(books).where(eq(books.slug, slug)).limit(1);
    return res[0] ? this.mapBook(res[0]) : null;
  }

  public async listBooks() {
    const res = await this.db.select().from(books).orderBy(desc(books.updatedAt));
    return res.map((r) => this.mapBook(r));
  }

  public async updateBook(
    id: string,
    patch: Partial<Pick<PersistentBookRow, 'title' | 'subtitle' | 'description' | 'status' | 'currentPages' | 'capacityPages'>>
  ) {
    const res = await this.db
      .update(books)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(books.id, id))
      .returning();
    return res[0] ? this.mapBook(res[0]) : null;
  }

  public async insertChapter(row: Omit<PersistentChapterRow, 'createdAt' | 'updatedAt'>) {
    const res = await this.db.insert(chapters).values(row).returning();
    return res[0]!;
  }

  public async listChaptersByBook(bookId: string) {
    return this.db.select().from(chapters).where(eq(chapters.bookId, bookId));
  }

  public async updateChapterContent(
    chapterId: string,
    patch: Partial<Pick<PersistentChapterRow, 'title' | 'contentJson' | 'contentHtml' | 'wordCount' | 'pageCount' | 'status'>>
  ) {
    const res = await this.db
      .update(chapters)
      .set({ ...patch, updatedAt: new Date() })
      .where(and(eq(chapters.id, chapterId)))
      .returning();
    return res[0] ?? null;
  }

  private mapBook(r: typeof books.$inferSelect): PersistentBookRow {
    return {
      id: r.id,
      title: r.title,
      subtitle: r.subtitle,
      hindiTitle: r.hindiTitle,
      description: r.description,
      slug: r.slug,
      bookType: r.bookType,
      theme: r.theme,
      capacityPages: r.capacityPages,
      currentPages: r.currentPages,
      status: r.status as BookStatus,
      language: r.language,
      authorId: r.authorId,
      institutionId: r.institutionId,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt
    };
  }
}

export interface BookActor {
  id: string;
  role: UserRole;
}

const PUBLIC_BOOK_STATUSES: ReadonlySet<BookStatus> = new Set([
  'published',
  'accepting_chapters',
  'pre_launch'
]);
const ADMIN_ROLES: ReadonlySet<UserRole> = new Set(['admin', 'super_admin']);

/**
 * Persistent Books & Blank Books Repository with OWASP A01 ownership & public-status isolation.
 */
export class PostgresBooksRepository {
  constructor(private readonly driver: BooksPersistenceDriver) {}

  public async createBook(
    actor: BookActor,
    input: {
      title: string;
      slug: string;
      bookType?: 'common' | 'individual' | 'institutional';
      theme?: string;
      capacityPages?: number;
      language?: 'en' | 'hi' | 'bilingual';
      institutionId?: string;
    }
  ): Promise<PersistentBookRow> {
    if (actor.role === 'reader') {
      throw new AppError('Forbidden: readers cannot create books', 403, 'FORBIDDEN');
    }
    const existing = await this.driver.findBookBySlug(input.slug.trim().toLowerCase());
    if (existing) {
      throw new AppError('A book with this slug already exists', 409, 'SLUG_EXISTS');
    }

    return this.driver.insertBook({
      id: crypto.randomUUID(),
      title: input.title.trim(),
      subtitle: null,
      hindiTitle: null,
      description: null,
      slug: input.slug.trim().toLowerCase(),
      bookType: input.bookType ?? 'individual',
      theme: input.theme ?? null,
      capacityPages: input.capacityPages ?? 200,
      currentPages: 0,
      status: 'draft',
      language: input.language ?? 'en',
      authorId: actor.id,
      institutionId: input.institutionId ?? null
    });
  }

  public async getBook(actor: BookActor | null, bookId: string): Promise<PersistentBookRow> {
    const book = await this.driver.findBookById(bookId);
    if (!book) {
      throw new AppError('Book not found', 404, 'BOOK_NOT_FOUND');
    }
    if (PUBLIC_BOOK_STATUSES.has(book.status)) {
      return book;
    }
    if (!actor || (!ADMIN_ROLES.has(actor.role) && book.authorId !== actor.id)) {
      throw new AppError('Book not found', 404, 'BOOK_NOT_FOUND');
    }
    return book;
  }

  public async addChapter(
    actor: BookActor,
    bookId: string,
    input: { title: string; pageCount: number; wordCount?: number }
  ): Promise<{ book: PersistentBookRow; chapter: PersistentChapterRow }> {
    const book = await this.getBook(actor, bookId);
    const canContribute =
      ADMIN_ROLES.has(actor.role) ||
      book.authorId === actor.id ||
      (book.status === 'accepting_chapters' && actor.role !== 'reader');
    if (!canContribute) {
      throw new AppError('Forbidden: cannot add chapter to this book', 403, 'FORBIDDEN');
    }

    if (book.currentPages + input.pageCount > book.capacityPages) {
      throw new AppError('Book page capacity exceeded', 409, 'CAPACITY_EXCEEDED');
    }

    const existingChapters = await this.driver.listChaptersByBook(bookId);
    const chapter = await this.driver.insertChapter({
      id: crypto.randomUUID(),
      bookId,
      authorId: actor.id,
      title: input.title.trim(),
      abstract: null,
      wordCount: input.wordCount ?? input.pageCount * 280,
      pageCount: input.pageCount,
      chapterNumber: existingChapters.length + 1,
      status: 'draft',
      contentJson: null,
      contentHtml: null
    });

    const updatedBook = (await this.driver.updateBook(bookId, {
      currentPages: book.currentPages + input.pageCount
    }))!;

    return { book: updatedBook, chapter };
  }

  public async updateStatus(
    actor: BookActor,
    bookId: string,
    status: BookStatus
  ): Promise<PersistentBookRow> {
    const book = await this.getBook(actor, bookId);
    if (!ADMIN_ROLES.has(actor.role) && book.authorId !== actor.id) {
      throw new AppError('Book not found', 404, 'BOOK_NOT_FOUND');
    }
    if (status === 'published' && !ADMIN_ROLES.has(actor.role)) {
      throw new AppError('Forbidden: only editorial admins can publish books', 403, 'FORBIDDEN');
    }
    return (await this.driver.updateBook(bookId, { status }))!;
  }
}

export function createPostgresBooksRepository(connectionString?: string): PostgresBooksRepository {
  const url = (connectionString ?? process.env.DATABASE_URL)?.trim();
  if (!url) {
    throw new AppError('DATABASE_URL is required for PostgreSQL books persistence', 500, 'MISSING_DATABASE_URL');
  }
  return new PostgresBooksRepository(new DrizzleBooksPersistenceDriver(createDbClient(url)));
}
