import { eq, desc } from 'drizzle-orm';
import type { BookDownloadCatalogEntry } from '../downloads-print/engine';
import { createDbClient, type DbClient } from '../index';
import { downloadsPrintCatalog } from '../schema/lane-b-stores';

export interface DownloadsPrintPersistenceDriver {
  saveBook(entry: BookDownloadCatalogEntry): Promise<BookDownloadCatalogEntry>;
  getBook(bookId: string): Promise<BookDownloadCatalogEntry | null>;
  getBookBySlug(slug: string): Promise<BookDownloadCatalogEntry | null>;
  listBooks(): Promise<BookDownloadCatalogEntry[]>;
}

export class DrizzleDownloadsPrintDriver implements DownloadsPrintPersistenceDriver {
  constructor(private readonly db: DbClient) {}

  public async saveBook(entry: BookDownloadCatalogEntry): Promise<BookDownloadCatalogEntry> {
    await this.db
      .insert(downloadsPrintCatalog)
      .values({
        bookId: entry.bookId,
        slug: entry.slug ?? undefined,
        ownerId: entry.ownerId,
        title: entry.title,
        authorName: entry.authorName,
        isbn: entry.isbn ?? undefined,
        isPaid: entry.isPaid,
        allowDownload: entry.allowDownload,
        buyerOrdersByUserId: entry.buyerOrdersByUserId,
        memberUserIds: entry.memberUserIds,
        chapters: entry.chapters,
        updatedAt: new Date(entry.updatedAt),
      })
      .onConflictDoUpdate({
        target: downloadsPrintCatalog.bookId,
        set: {
          slug: entry.slug ?? undefined,
          title: entry.title,
          authorName: entry.authorName,
          isbn: entry.isbn ?? undefined,
          isPaid: entry.isPaid,
          allowDownload: entry.allowDownload,
          buyerOrdersByUserId: entry.buyerOrdersByUserId,
          memberUserIds: entry.memberUserIds,
          chapters: entry.chapters,
          updatedAt: new Date(entry.updatedAt),
        },
      });

    return entry;
  }

  public async getBook(bookId: string): Promise<BookDownloadCatalogEntry | null> {
    const rows = await this.db
      .select()
      .from(downloadsPrintCatalog)
      .where(eq(downloadsPrintCatalog.bookId, bookId))
      .limit(1);

    if (!rows || rows.length === 0) return null;
    return this.mapRow(rows[0]!);
  }

  public async getBookBySlug(slug: string): Promise<BookDownloadCatalogEntry | null> {
    const rows = await this.db
      .select()
      .from(downloadsPrintCatalog)
      .where(eq(downloadsPrintCatalog.slug, slug))
      .limit(1);

    if (!rows || rows.length === 0) return null;
    return this.mapRow(rows[0]!);
  }

  public async listBooks(): Promise<BookDownloadCatalogEntry[]> {
    const rows = await this.db
      .select()
      .from(downloadsPrintCatalog)
      .orderBy(desc(downloadsPrintCatalog.updatedAt));

    return rows.map((r) => this.mapRow(r));
  }

  private mapRow(r: any): BookDownloadCatalogEntry {
    return {
      bookId: r.bookId,
      slug: r.slug,
      ownerId: r.ownerId,
      title: r.title,
      authorName: r.authorName,
      isbn: r.isbn,
      isPaid: r.isPaid,
      allowDownload: r.allowDownload,
      buyerOrdersByUserId: r.buyerOrdersByUserId ?? {},
      memberUserIds: r.memberUserIds ?? [],
      chapters: r.chapters ?? [],
      updatedAt: new Date(r.updatedAt).toISOString(),
    };
  }
}

export class InMemoryDownloadsPrintDriver implements DownloadsPrintPersistenceDriver {
  private readonly books = new Map<string, BookDownloadCatalogEntry>();
  private readonly slugIndex = new Map<string, string>();

  public async saveBook(entry: BookDownloadCatalogEntry): Promise<BookDownloadCatalogEntry> {
    this.books.set(entry.bookId, JSON.parse(JSON.stringify(entry)));
    if (entry.slug) {
      this.slugIndex.set(entry.slug, entry.bookId);
    }
    return entry;
  }
  public async getBook(bookId: string): Promise<BookDownloadCatalogEntry | null> {
    const b = this.books.get(bookId);
    return b ? JSON.parse(JSON.stringify(b)) : null;
  }
  public async getBookBySlug(slug: string): Promise<BookDownloadCatalogEntry | null> {
    const id = this.slugIndex.get(slug);
    if (!id) return null;
    return this.getBook(id);
  }
  public async listBooks(): Promise<BookDownloadCatalogEntry[]> {
    return Array.from(this.books.values()).map((b) => JSON.parse(JSON.stringify(b)));
  }
}

export class DownloadsPrintPgRepository {
  private readonly driver: DownloadsPrintPersistenceDriver;

  constructor(driver?: DownloadsPrintPersistenceDriver) {
    if (driver) {
      this.driver = driver;
    } else if (process.env.DATABASE_URL) {
      const db = createDbClient(process.env.DATABASE_URL);
      this.driver = new DrizzleDownloadsPrintDriver(db);
    } else {
      this.driver = new InMemoryDownloadsPrintDriver();
    }
  }

  public async save(entry: BookDownloadCatalogEntry) {
    return this.driver.saveBook(entry);
  }
  public async get(bookId: string) {
    return this.driver.getBook(bookId);
  }
  public async getBySlug(slug: string) {
    return this.driver.getBookBySlug(slug);
  }
  public async list() {
    return this.driver.listBooks();
  }
}
