import crypto from 'node:crypto';
import {
  type IndividualBook,
  type CreateIndividualBookRequest,
  type UserContext,
} from '@waims/types';
import { logAuditEvent } from '../audit';

export class IndividualBookService {
  private books = new Map<string, IndividualBook>();

  /**
   * Creates an individual book publication for an author.
   * Security OWASP A01: Author creates their own book.
   */
  public async createIndividualBook(
    req: CreateIndividualBookRequest,
    actor: UserContext
  ): Promise<IndividualBook> {
    const id = `ib-${crypto.randomUUID()}`;
    const slug = req.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const now = new Date().toISOString();

    const chapters = req.chapterId
      ? [
          {
            id: req.chapterId,
            title: req.title,
            pages: 15, // Initial chapter pages estimate
          },
        ]
      : [];

    const book: IndividualBook = {
      id,
      title: req.title,
      subtitle: req.subtitle,
      slug,
      authorId: actor.id,
      authorName: req.authorName,
      stream: req.stream,
      targetPages: req.targetPages,
      currentPages: chapters.reduce((sum, c) => sum + c.pages, 0),
      trimSize: req.trimSize,
      layoutTemplateId: req.layoutTemplateId,
      language: req.language,
      description: req.description,
      status: 'draft',
      initialChapterId: req.chapterId,
      chapters,
      createdAt: now,
      updatedAt: now,
    };

    this.books.set(id, book);

    await logAuditEvent({
      userId: actor.id,
      action: 'individual_book_created',
      resourceType: 'individual_book',
      resourceId: id,
      details: {
        title: req.title,
        trimSize: req.trimSize,
        layoutTemplateId: req.layoutTemplateId,
        stream: req.stream,
        targetPages: req.targetPages,
        initialChapterId: req.chapterId,
      },
    });

    return book;
  }

  /**
   * Retrieves an individual book by ID or slug.
   */
  public getIndividualBook(idOrSlug: string): IndividualBook | null {
    const direct = this.books.get(idOrSlug);
    if (direct) return direct;

    for (const b of this.books.values()) {
      if (b.slug === idOrSlug) return b;
    }
    return null;
  }

  /**
   * Lists individual books by author or stream.
   */
  public listIndividualBooks(filter?: { authorId?: string; stream?: string }): IndividualBook[] {
    return Array.from(this.books.values()).filter((b) => {
      if (filter?.authorId && b.authorId !== filter.authorId) return false;
      if (filter?.stream && b.stream !== filter.stream) return false;
      return true;
    });
  }

  public reset(): void {
    this.books.clear();
  }
}

export const defaultIndividualBookService = new IndividualBookService();
