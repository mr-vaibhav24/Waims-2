import type { RecommendationItem } from '@waims/types';
import type { CatalogBook } from './content_recs';

export interface UserReadingSignal {
  bookId: string;
  readingMinutes: number;
  chaptersCompleted: number;
  liked?: boolean;
  bookmarked?: boolean;
  lastInteractedAt: Date;
}

/**
 * Generates personalized "For You" recommendations combining user engagement signals,
 * cold-start fallback to editorial picks/trending, and DPDP privacy consent verification.
 */
export function computeForYouFeed(params: {
  userId?: string;
  userSignals?: UserReadingSignal[];
  catalog: CatalogBook[];
  limit?: number;
  includeEditorial?: boolean;
  dpdpConsent?: boolean;
}): { items: RecommendationItem[]; isColdStart: boolean } {
  const {
    userSignals = [],
    catalog,
    limit = 6,
    includeEditorial = true,
    dpdpConsent = true,
  } = params;

  // Strict catalog filter: only published & AI opt-in books can ever be recommended
  const validCatalog = catalog.filter((b) => b.status === 'published' && b.aiOptIn === true);

  // Separate editorial spotlight books
  const editorialBooks = validCatalog.filter((b) => b.editorialSpotlight === true);

  // If user has not consented to DPDP tracking or has < 2 signals, trigger safe cold-start
  const effectiveSignals = dpdpConsent ? userSignals : [];
  const isColdStart = effectiveSignals.length < 2;

  if (isColdStart) {
    const coldStartItems: RecommendationItem[] = [];

    // 1. Add editorial spotlight picks first
    for (const book of editorialBooks.slice(0, 3)) {
      coldStartItems.push({
        bookId: book.bookId,
        title: book.title,
        subtitle: book.subtitle,
        authorId: book.authorId,
        authorName: book.authorName,
        theme: book.theme,
        score: 0.98,
        reason: 'WAIMS Academic Editorial Spotlight',
        recType: 'editorial',
        isEditorial: true,
      });
    }

    // 2. Fill remainder with trending / highly rated catalog books
    for (const book of validCatalog) {
      if (coldStartItems.some((item) => item.bookId === book.bookId)) continue;
      coldStartItems.push({
        bookId: book.bookId,
        title: book.title,
        subtitle: book.subtitle,
        authorId: book.authorId,
        authorName: book.authorName,
        theme: book.theme,
        score: 0.85,
        reason: 'Trending in Academic Research',
        recType: 'trending',
        isEditorial: Boolean(book.editorialSpotlight),
      });
      if (coldStartItems.length >= limit) break;
    }

    return {
      items: coldStartItems.slice(0, limit),
      isColdStart: true,
    };
  }

  // User has valid reading signals & DPDP consent:
  // Calculate affinity weights per thematic category from history
  const themeWeights = new Map<string, number>();
  const readBookIds = new Set<string>();

  for (const sig of effectiveSignals) {
    readBookIds.add(sig.bookId);
    const book = validCatalog.find((b) => b.bookId === sig.bookId);
    if (!book || !book.theme) continue;

    // Weight score: reading minutes * 0.1 + chapters * 1.0 + like (2.0)
    let weight = (sig.readingMinutes || 0) * 0.1 + (sig.chaptersCompleted || 0);
    if (sig.liked) weight += 2.0;
    if (sig.bookmarked) weight += 1.0;

    themeWeights.set(book.theme, (themeWeights.get(book.theme) || 0) + weight);
  }

  // Score unread books by theme affinity
  const scoredItems: RecommendationItem[] = [];
  for (const book of validCatalog) {
    if (readBookIds.has(book.bookId)) continue; // Don't recommend books already read

    const themeWeight = book.theme ? themeWeights.get(book.theme) || 0 : 0;
    const baseScore = themeWeight > 0 ? Math.min(0.95, 0.5 + themeWeight * 0.05) : 0.4;

    scoredItems.push({
      bookId: book.bookId,
      title: book.title,
      subtitle: book.subtitle,
      authorId: book.authorId,
      authorName: book.authorName,
      theme: book.theme,
      score: Math.round(baseScore * 100) / 100,
      reason: book.theme && themeWeight > 0
        ? `Based on your reading in ${book.theme}`
        : 'Recommended for you',
      recType: 'for_you',
      isEditorial: Boolean(book.editorialSpotlight),
    });
  }

  scoredItems.sort((a, b) => b.score - a.score);

  // Guarantee at least 1 editorial spotlight pick is mixed in
  if (includeEditorial && editorialBooks.length > 0) {
    const unreadEditorial = editorialBooks.find((b) => !readBookIds.has(b.bookId));
    if (unreadEditorial && !scoredItems.slice(0, limit).some((item) => item.bookId === unreadEditorial.bookId)) {
      // Replace or insert at position 2
      const editorialItem: RecommendationItem = {
        bookId: unreadEditorial.bookId,
        title: unreadEditorial.title,
        subtitle: unreadEditorial.subtitle,
        authorId: unreadEditorial.authorId,
        authorName: unreadEditorial.authorName,
        theme: unreadEditorial.theme,
        score: 0.99,
        reason: 'WAIMS Academic Editorial Spotlight',
        recType: 'editorial',
        isEditorial: true,
      };
      if (scoredItems.length >= 2) {
        scoredItems.splice(1, 0, editorialItem);
      } else {
        scoredItems.unshift(editorialItem);
      }
    }
  }

  return {
    items: scoredItems.slice(0, limit),
    isColdStart: false,
  };
}
