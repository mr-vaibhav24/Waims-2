import type {
  RecommendationFeedRequest,
  RecommendationFeedResponse,
  RecommendationItem,
  RecommendationStatsResponse,
  RecommendationTrackingEvent,
} from '@waims/types';
import {
  computeMoreLikeThis,
  computeCoAuthorRecommendations,
  type CatalogBook,
} from './content_recs';
import {
  computeForYouFeed,
  type UserReadingSignal,
} from './signals_pipeline';
import {
  assignVariant,
  ABTestingFramework,
  type RecommendationVariant,
} from './ab_framework';

export class RecommendationsEngine {
  private catalog: Map<string, CatalogBook> = new Map();
  private userSignals: Map<string, UserReadingSignal[]> = new Map();
  private abFramework = new ABTestingFramework();

  constructor(initialCatalog: CatalogBook[] = []) {
    for (const book of initialCatalog) {
      this.catalog.set(book.bookId, book);
    }
  }

  public registerBook(book: CatalogBook): void {
    this.catalog.set(book.bookId, book);
  }

  public registerUserSignal(userId: string, signal: UserReadingSignal): void {
    const existing = this.userSignals.get(userId) || [];
    existing.push(signal);
    this.userSignals.set(userId, existing);
  }

  public getMoreLikeThis(bookId: string, limit = 5): RecommendationItem[] {
    const target = this.catalog.get(bookId);
    if (!target) return [];
    return computeMoreLikeThis(target, Array.from(this.catalog.values()), limit);
  }

  public getCoAuthorRecommendations(bookId: string, limit = 5): RecommendationItem[] {
    const target = this.catalog.get(bookId);
    if (!target) return [];
    return computeCoAuthorRecommendations(target, Array.from(this.catalog.values()), limit);
  }

  public getFeed(request: RecommendationFeedRequest): RecommendationFeedResponse {
    const {
      userId,
      bookId,
      limit = 6,
      variant: requestedVariant = 'auto',
      includeEditorial = true,
      dpdpConsent = true,
    } = request;

    // 1. Assign A/B testing variant
    const variant: RecommendationVariant =
      requestedVariant === 'variant_A' || requestedVariant === 'variant_B'
        ? requestedVariant
        : assignVariant(userId || bookId);

    const catalogList = Array.from(this.catalog.values());

    // 2. Execute variant algorithm
    if (variant === 'variant_A') {
      // Variant A: Content-Heavy / Vector-First algorithm
      if (bookId && this.catalog.has(bookId)) {
        const target = this.catalog.get(bookId)!;
        const moreLikeThis = computeMoreLikeThis(target, catalogList, limit);
        return {
          items: moreLikeThis,
          variant: 'variant_A',
          algorithm: 'content_vector_cosine_bge_m3',
          isColdStart: false,
          total: moreLikeThis.length,
        };
      }

      // If no specific bookId is provided, generate content-based feed from user's last read book
      const signals = userId && dpdpConsent ? this.userSignals.get(userId) || [] : [];
      if (signals.length > 0) {
        const lastSignal = signals[signals.length - 1];
        const lastBook = this.catalog.get(lastSignal.bookId);
        if (lastBook) {
          const recs = computeMoreLikeThis(lastBook, catalogList, limit);
          return {
            items: recs,
            variant: 'variant_A',
            algorithm: 'content_vector_last_interacted',
            isColdStart: false,
            total: recs.length,
          };
        }
      }

      // Cold-start fallback for variant A
      const coldStart = computeForYouFeed({
        userId,
        userSignals: [],
        catalog: catalogList,
        limit,
        includeEditorial,
        dpdpConsent,
      });

      return {
        items: coldStart.items,
        variant: 'variant_A',
        algorithm: 'editorial_spotlight_coldstart',
        isColdStart: true,
        total: coldStart.items.length,
      };
    } else {
      // Variant B: Hybrid Engagement Signals Algorithm
      const signals = userId ? this.userSignals.get(userId) || [] : [];
      const res = computeForYouFeed({
        userId,
        userSignals: signals,
        catalog: catalogList,
        limit,
        includeEditorial,
        dpdpConsent,
      });

      return {
        items: res.items,
        variant: 'variant_B',
        algorithm: 'hybrid_engagement_thematic_affinity',
        isColdStart: res.isColdStart,
        total: res.items.length,
      };
    }
  }

  public trackEvent(event: RecommendationTrackingEvent): void {
    this.abFramework.logEvent(event);
  }

  public getAdminStats(): RecommendationStatsResponse {
    const stats = this.abFramework.getStats();

    // Populate book titles if known in catalog
    const populatedTopBooks = stats.topRecommendedBooks.map((b) => {
      const book = this.catalog.get(b.bookId);
      return {
        ...b,
        title: book ? book.title : b.title,
      };
    });

    return {
      ...stats,
      topRecommendedBooks: populatedTopBooks,
    };
  }

  public clear(): void {
    this.catalog.clear();
    this.userSignals.clear();
    this.abFramework.reset();
  }
}
