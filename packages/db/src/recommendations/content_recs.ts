import type { RecommendationItem } from '@waims/types';

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

export interface CatalogBook {
  bookId: string;
  title: string;
  subtitle?: string;
  authorId: string;
  authorName: string;
  coAuthorIds?: string[];
  coAuthorNames?: string[];
  theme?: string;
  tags?: string[];
  embedding: number[];
  status: 'draft' | 'review' | 'published' | 'archived';
  aiOptIn: boolean;
  editorialSpotlight?: boolean;
}

/**
 * Computes "More Like This" recommendations based on BGE-M3 vector cosine similarity.
 * Excludes unpublished works and works with aiOptIn === false.
 */
export function computeMoreLikeThis(
  targetBook: CatalogBook,
  catalog: CatalogBook[],
  limit = 5
): RecommendationItem[] {
  // If target book is not published or opted out, do not compute recs
  if (targetBook.status !== 'published' || !targetBook.aiOptIn) {
    return [];
  }

  const candidates = catalog.filter(
    (b) =>
      b.bookId !== targetBook.bookId &&
      b.status === 'published' &&
      b.aiOptIn === true
  );

  const scored: Array<{ book: CatalogBook; score: number }> = [];

  for (const candidate of candidates) {
    const sim = cosineSimilarity(targetBook.embedding, candidate.embedding);
    // Theme boost if books share the exact same thematic category
    const themeBonus = targetBook.theme && candidate.theme && targetBook.theme === candidate.theme ? 0.05 : 0;
    const finalScore = Math.min(1.0, Math.max(0, sim + themeBonus));
    scored.push({ book: candidate, score: Math.round(finalScore * 1000) / 1000 });
  }

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map(({ book, score }) => ({
    bookId: book.bookId,
    title: book.title,
    subtitle: book.subtitle,
    authorId: book.authorId,
    authorName: book.authorName,
    theme: book.theme,
    score,
    reason: `Similar research themes to "${targetBook.title}"`,
    recType: 'more_like_this',
    isEditorial: Boolean(book.editorialSpotlight),
  }));
}

/**
 * Computes recommendations from co-authors or authors of related works in the same subject.
 */
export function computeCoAuthorRecommendations(
  targetBook: CatalogBook,
  catalog: CatalogBook[],
  limit = 5
): RecommendationItem[] {
  if (targetBook.status !== 'published' || !targetBook.aiOptIn) {
    return [];
  }

  const coAuthors = new Set(targetBook.coAuthorIds || []);
  const authorId = targetBook.authorId;

  const matches = catalog.filter((b) => {
    if (b.bookId === targetBook.bookId) return false;
    if (b.status !== 'published' || !b.aiOptIn) return false;

    // Match if written by the same author or any co-author
    const isSameAuthor = b.authorId === authorId;
    const isAuthorInCoAuthors = coAuthors.has(b.authorId);
    const hasSharedCoAuthor = (b.coAuthorIds || []).some((id) => coAuthors.has(id) || id === authorId);
    return isSameAuthor || isAuthorInCoAuthors || hasSharedCoAuthor;
  });

  return matches.slice(0, limit).map((book) => ({
    bookId: book.bookId,
    title: book.title,
    subtitle: book.subtitle,
    authorId: book.authorId,
    authorName: book.authorName,
    theme: book.theme,
    score: 0.95,
    reason: `Also by ${book.authorName} and research collaborators`,
    recType: 'co_author',
    isEditorial: Boolean(book.editorialSpotlight),
  }));
}
