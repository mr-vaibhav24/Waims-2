import crypto from 'node:crypto';
import {
  type BlankBook,
  type BlankBookStatus,
  type AcademicStream,
  type CreateBlankBookRequest,
  type UpdateBlankBookRequest,
  type BookPlacementEligibility,
  type UserContext,
} from '@waims/types';
import { CapacityService } from './capacity';
import { SEED_THEMATIC_BOOKS } from './seed';
import { logAuditEvent } from '../audit';

export class BlankBookStore {
  private books = new Map<string, BlankBook>();

  constructor() {
    // QC (P1-T12): the seed books are SAMPLE data with invented fill levels, chapters and prices.
    // Load them only in development/tests (or when WAIMS_SEED_SAMPLE_DATA=1), never by default in production.
    const env = process.env.NODE_ENV;
    if (env === 'development' || env === 'test' || process.env.WAIMS_SEED_SAMPLE_DATA === '1') this.seed();
  }

  /**
   * Loads SAMPLE thematic blank books (development, demos and tests only).
   */
  public seed(): void {
    this.books.clear();
    for (const b of SEED_THEMATIC_BOOKS) {
      // Re-calculate live capacity upon seeding
      const cap = CapacityService.calculateCapacity(b);
      this.books.set(b.id, {
        ...b,
        remainingPages: cap.remainingPages,
        percentFull: cap.percentFull,
      });
    }
  }

  /**
   * Lists all thematic blank books with optional filters.
   */
  public listBooks(filter?: {
    stream?: AcademicStream;
    status?: BlankBookStatus;
    language?: string;
    targetGeography?: string;
    maxPriceInr?: number;
    qrateScore?: number;
  }): BlankBook[] {
    const list = Array.from(this.books.values());

    return list.filter((b) => {
      if (filter?.stream && b.stream !== filter.stream) return false;
      if (filter?.status && b.status !== filter.status) return false;
      if (filter?.language && b.language !== filter.language && b.language !== 'bilingual') return false;
      if (filter?.targetGeography && b.targetGeography !== 'Global' && b.targetGeography !== filter.targetGeography) return false;
      if (filter?.maxPriceInr && b.priceInr > filter.maxPriceInr) return false;
      if (filter?.qrateScore !== undefined && filter.qrateScore < b.minQrateScore) return false;
      return true;
    });
  }

  /**
   * Retrieves a blank book by its ID or unique slug.
   */
  public getBook(idOrSlug: string): BlankBook | null {
    const direct = this.books.get(idOrSlug);
    if (direct) return direct;

    for (const b of this.books.values()) {
      if (b.slug === idOrSlug) return b;
    }
    return null;
  }

  /**
   * Creates a new thematic blank book (Security A01: admin only).
   */
  public async createBook(req: CreateBlankBookRequest, actor: UserContext): Promise<BlankBook> {
    if (actor.role !== 'admin' && actor.role !== 'super_admin') {
      throw new Error('Forbidden: Only WAIMS administrators may create thematic blank books');
    }

    const id = `bb-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const slug = req.slug || req.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    const sections = (req.sections || []).map((s, idx) => ({
      ...s,
      id: s.id || `sec-${idx + 1}`,
      usedPages: 0,
      acceptedChapterIds: [],
    }));

    const book: BlankBook = {
      id,
      theme: req.theme,
      title: req.title,
      subtitle: req.subtitle,
      slug,
      stream: req.stream,
      language: req.language,
      capacityPages: req.capacityPages,
      usedPages: 0,
      reservedPages: 0,
      remainingPages: req.capacityPages,
      percentFull: 0,
      minQrateScore: req.minQrateScore,
      targetGeography: req.targetGeography,
      priceInr: req.priceInr,
      priceUsd: req.priceUsd,
      introPage: req.introPage,
      sections,
      status: 'open',
      totalSubmissionsReceived: 0,
      totalSubmissionsAccepted: 0,
      totalSubmissionsRejected: 0,
      acceptanceRatePercent: 0,
      coverImageUrl: req.coverImageUrl,
      isbn: req.isbn,
      eventLaunchId: req.eventLaunchId,
      createdAt: now,
      updatedAt: now,
    };

    this.books.set(id, book);

    await logAuditEvent({
      userId: actor.id,
      action: 'role_change',
      resourceType: 'blank_book',
      resourceId: id,
      details: {
        action: 'blank_book_created',
        title: req.title,
        theme: req.theme,
        capacityPages: req.capacityPages,
        stream: req.stream,
      },
    });

    return book;
  }

  /**
   * Updates an existing blank book (Security A01 + A09: audited status and price updates).
   */
  public async updateBook(id: string, req: UpdateBlankBookRequest, actor: UserContext): Promise<BlankBook> {
    if (actor.role !== 'admin' && actor.role !== 'super_admin') {
      throw new Error('Forbidden: Only WAIMS administrators may update thematic blank books');
    }

    const book = this.books.get(id);
    if (!book) {
      throw new Error(`Blank book ${id} not found`);
    }

    const previousStatus = book.status;
    const previousPriceInr = book.priceInr;

    if (req.theme !== undefined) book.theme = req.theme;
    if (req.title !== undefined) book.title = req.title;
    if (req.subtitle !== undefined) book.subtitle = req.subtitle;
    if (req.stream !== undefined) book.stream = req.stream;
    if (req.language !== undefined) book.language = req.language;
    if (req.capacityPages !== undefined) book.capacityPages = req.capacityPages;
    if (req.minQrateScore !== undefined) book.minQrateScore = req.minQrateScore;
    if (req.targetGeography !== undefined) book.targetGeography = req.targetGeography;
    if (req.priceInr !== undefined) book.priceInr = req.priceInr;
    if (req.priceUsd !== undefined) book.priceUsd = req.priceUsd;
    if (req.introPage !== undefined) book.introPage = req.introPage;
    if (req.sections !== undefined) {
      book.sections = req.sections.map((s, idx) => ({
        id: s.id || `sec-${idx + 1}`,
        title: s.title,
        description: s.description,
        allocatedPages: s.allocatedPages,
        usedPages: s.usedPages ?? 0,
        acceptedChapterIds: s.acceptedChapterIds ?? [],
      }));
    }
    if (req.status !== undefined) book.status = req.status;
    if (req.coverImageUrl !== undefined) book.coverImageUrl = req.coverImageUrl;
    if (req.isbn !== undefined) book.isbn = req.isbn;
    if (req.eventLaunchId !== undefined) book.eventLaunchId = req.eventLaunchId;

    const cap = CapacityService.calculateCapacity(book);
    book.remainingPages = cap.remainingPages;
    book.percentFull = cap.percentFull;
    book.updatedAt = new Date().toISOString();

    // Audit status or price modifications (Security A09)
    if (req.status && req.status !== previousStatus) {
      await logAuditEvent({
        userId: actor.id,
        action: 'editorial_decision',
        resourceType: 'blank_book',
        resourceId: id,
        details: {
          action: 'book_status_changed',
          from: previousStatus,
          to: req.status,
        },
      });
    }

    if (req.priceInr && req.priceInr !== previousPriceInr) {
      await logAuditEvent({
        userId: actor.id,
        action: 'editorial_decision',
        resourceType: 'blank_book',
        resourceId: id,
        details: {
          action: 'book_price_changed',
          from: previousPriceInr,
          to: req.priceInr,
        },
      });
    }

    return book;
  }

  /**
   * Records a chapter decision (accepted/rejected) and updates capacity and acceptance-rate metrics.
   */
  public async recordSubmissionDecision(
    bookId: string,
    decision: 'accepted' | 'rejected',
    pageCount: number = 0,
    sectionId?: string,
    chapterId?: string
  ): Promise<BlankBook> {
    const book = this.books.get(bookId);
    if (!book) {
      throw new Error(`Blank book ${bookId} not found`);
    }

    book.totalSubmissionsReceived += 1;

    if (decision === 'accepted') {
      book.totalSubmissionsAccepted += 1;
      book.usedPages += pageCount;

      if (sectionId) {
        const sec = book.sections.find((s) => s.id === sectionId);
        if (sec) {
          sec.usedPages += pageCount;
          if (chapterId && !sec.acceptedChapterIds.includes(chapterId)) {
            sec.acceptedChapterIds.push(chapterId);
          }
        }
      }

      const cap = CapacityService.calculateCapacity(book);
      book.remainingPages = cap.remainingPages;
      book.percentFull = cap.percentFull;

      // Auto-transition to 'full' if capacity is exhausted
      if (cap.isFull && book.status === 'open') {
        book.status = 'full';
      }
    } else {
      book.totalSubmissionsRejected += 1;
    }

    book.acceptanceRatePercent = CapacityService.calculateAcceptanceRate(
      book.totalSubmissionsReceived,
      book.totalSubmissionsAccepted
    );

    book.updatedAt = new Date().toISOString();
    return book;
  }

  /**
   * Executes the book launch rule: book transitions from 'full' to 'launched' (Security A09).
   */
  public async launchBook(bookId: string, eventLaunchId?: string, actor?: UserContext): Promise<BlankBook> {
    const book = this.books.get(bookId);
    if (!book) {
      throw new Error(`Blank book ${bookId} not found`);
    }

    const now = new Date().toISOString();
    book.status = 'launched';
    book.launchedAt = now;
    if (eventLaunchId) {
      book.eventLaunchId = eventLaunchId;
    }
    book.updatedAt = now;

    if (actor) {
      await logAuditEvent({
        userId: actor.id,
        action: 'editorial_decision',
        resourceType: 'blank_book',
        resourceId: bookId,
        details: {
          action: 'book_launched',
          title: book.title,
          eventLaunchId: book.eventLaunchId,
        },
      });
    }

    return book;
  }

  /**
   * Evaluates chapter placement eligibility against minimum Qrate score and space capacity.
   */
  public checkEligibility(
    bookId: string,
    chapter: { pageCount: number; qrateScore: number; sectionId?: string }
  ): BookPlacementEligibility {
    const book = this.books.get(bookId);
    if (!book) {
      return {
        bookId,
        eligible: false,
        reasons: ['Book not found'],
        remainingPages: 0,
        minQrateRequired: 0,
        priceInr: 0,
        priceUsd: 0,
      };
    }

    const reasons: string[] = [];

    // Security check: minimum Qrate score must be met (money alone cannot buy placement)
    if (chapter.qrateScore < book.minQrateScore) {
      reasons.push(
        `Qrate score of ${chapter.qrateScore} does not meet the minimum requirement of ${book.minQrateScore} for this volume`
      );
    }

    const spaceCheck = CapacityService.canAccommodate(book, chapter.pageCount, chapter.sectionId);
    if (!spaceCheck.allowed) {
      reasons.push(spaceCheck.reason || 'Insufficient space');
    }

    return {
      bookId,
      eligible: reasons.length === 0,
      reasons,
      remainingPages: book.remainingPages,
      minQrateRequired: book.minQrateScore,
      priceInr: book.priceInr,
      priceUsd: book.priceUsd,
    };
  }

  public reset(): void {
    this.seed();
  }
}

const g_defaultBlankBookStore = globalThis as unknown as { __defaultBlankBookStore?: BlankBookStore };
export const defaultBlankBookStore: BlankBookStore = (g_defaultBlankBookStore.__defaultBlankBookStore ??= new BlankBookStore());

