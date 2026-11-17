import { sql } from 'drizzle-orm';
import type { SearchQuery, SearchResponse, SearchResultItem } from '@waims/types';

export interface SearchableBook {
  id: string;
  title: string;
  subtitle?: string | null;
  hindiTitle?: string | null;
  hindiDescription?: string | null;
  description?: string | null;
  keywords?: string | null;
  slug: string;
  bookType: string;
  theme?: string | null;
  status: string;
  language: string;
  capacityPages: number;
  currentPages: number;
  coverUrl?: string | null;
  authorName?: string;
  createdAt?: Date | string;
}

/**
 * Generate PostgreSQL full-text search vector SQL expressions
 */
export function buildTsvectorSQL(englishCols: string[], hindiCols: string[]) {
  const enParts = englishCols.map(c => `coalesce(${c}, '')`).join(` || ' ' || `);
  const hiParts = hindiCols.map(c => `coalesce(${c}, '')`).join(` || ' ' || `);

  return {
    englishVector: sql.raw(`to_tsvector('english', ${enParts})`),
    hindiVector: sql.raw(`to_tsvector('simple', ${hiParts})`)
  };
}

/**
 * Trigram extraction for fuzzy search matching
 */
export function getTrigrams(str: string): Set<string> {
  const normalized = `  ${str.toLowerCase().trim()} `;
  const trigrams = new Set<string>();
  for (let i = 0; i < normalized.length - 2; i++) {
    trigrams.add(normalized.slice(i, i + 3));
  }
  return trigrams;
}

/**
 * Compute Trigram Similarity (Dice coefficient) between two strings
 */
export function computeTrigramSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  const triA = getTrigrams(a);
  const triB = getTrigrams(b);
  if (triA.size === 0 || triB.size === 0) return 0;

  let intersection = 0;
  for (const t of triA) {
    if (triB.has(t)) intersection++;
  }
  return (2 * intersection) / (triA.size + triB.size);
}

/**
 * Compute Trigram Similarity (Dice coefficient) given pre-computed trigrams for query token
 */
export function computeFastTrigramSimilarity(word: string, queryTrigrams: Set<string>, queryLen: number): number {
  if (Math.abs(word.length - queryLen) > 3) return 0;
  const triA = getTrigrams(word);
  if (triA.size === 0 || queryTrigrams.size === 0) return 0;

  let intersection = 0;
  for (const t of triA) {
    if (queryTrigrams.has(t)) intersection++;
  }
  return (2 * intersection) / (triA.size + queryTrigrams.size);
}

/**
 * Compute maximum Trigram similarity between a pre-computed query token and any word in text
 */
export function computeWordTrigramSimilarity(words: string[], queryTrigrams: Set<string>, queryLen: number): number {
  let maxSim = 0;
  for (const w of words) {
    const sim = computeFastTrigramSimilarity(w, queryTrigrams, queryLen);
    if (sim > maxSim) maxSim = sim;
    if (maxSim > 0.8) break; // High match shortcut
  }
  return maxSim;
}

/**
 * Check if text contains Devanagari script (Unicode range \u0900-\u097F)
 */
export function isDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

/**
 * Tokenize string preserving both English alphanumeric and Devanagari characters
 */
export function tokenizeQuery(text: string): string[] {
  return text
    .toLowerCase()
    .trim()
    .split(/[\s,.;:!?()[\]{}"'\\/-]+/)
    .filter(t => t.length > 0);
}

/**
 * In-memory Search Engine matching PostgreSQL FTS + pg_trgm logic
 */
export function searchBooksInMemory(
  books: SearchableBook[],
  query: SearchQuery
): SearchResponse {
  const start = performance.now();
  const q = (query.q || '').trim();
  const tokens = tokenizeQuery(q);

  const filtered = books.filter(b => {
    // Language filter
    if (query.lang && query.lang !== 'all' && b.language !== query.lang) {
      return false;
    }
    // Book type filter
    if (query.bookType && query.bookType !== 'all' && b.bookType !== query.bookType) {
      return false;
    }
    // Status filter
    if (query.status && query.status !== 'all' && b.status !== query.status) {
      return false;
    }
    // Theme filter
    if (query.theme && b.theme && !b.theme.toLowerCase().includes(query.theme.toLowerCase())) {
      return false;
    }
    // Page count filters
    if (query.minPages !== undefined && b.currentPages < query.minPages) {
      return false;
    }
    if (query.maxPages !== undefined && b.currentPages > query.maxPages) {
      return false;
    }
    return true;
  });

  // Pre-compute token trigrams once per search request
  const preparedTokens = tokens.map(t => ({
    token: t,
    len: t.length,
    trigrams: getTrigrams(t),
    isDev: isDevanagari(t)
  }));

  // Calculate scores if search query is provided
  const scoredItems: Array<{ book: SearchableBook; score: number; snippet: string }> = [];

  for (const b of filtered) {
    if (tokens.length === 0) {
      scoredItems.push({ book: b, score: 1, snippet: b.description || b.subtitle || '' });
      continue;
    }

    let score = 0;
    const titleLower = b.title.toLowerCase();
    const hindiTitleLower = (b.hindiTitle || '').toLowerCase();
    const subLower = (b.subtitle || '').toLowerCase();
    const descLower = (b.description || '').toLowerCase();
    const hindiDescLower = (b.hindiDescription || '').toLowerCase();
    const kwLower = (b.keywords || '').toLowerCase();
    const authorLower = (b.authorName || '').toLowerCase();
    const qLower = q.toLowerCase();

    // Exact full string matches
    if (titleLower === qLower || hindiTitleLower === qLower) {
      score += 150;
    } else if (titleLower.startsWith(qLower) || hindiTitleLower.startsWith(qLower)) {
      score += 90;
    } else if (titleLower.includes(qLower) || hindiTitleLower.includes(qLower)) {
      score += 70;
    }

    // Token-based matching & fuzzy word matching
    const titleWords = tokenizeQuery(titleLower);
    const hindiTitleWords = tokenizeQuery(hindiTitleLower);
    const subWords = subLower ? tokenizeQuery(subLower) : [];

    for (const pt of preparedTokens) {
      const t = pt.token;
      if (titleLower.includes(t)) {
        score += 35;
      } else {
        const sim = computeWordTrigramSimilarity(titleWords, pt.trigrams, pt.len);
        if (sim >= 0.5) score += Math.round(sim * 30);
      }

      if (hindiTitleLower.includes(t)) {
        score += 35;
      } else if (pt.isDev) {
        const sim = computeWordTrigramSimilarity(hindiTitleWords, pt.trigrams, pt.len);
        if (sim >= 0.45) score += Math.round(sim * 30);
      }

      if (subLower.includes(t)) {
        score += 20;
      } else if (subWords.length > 0) {
        const sim = computeWordTrigramSimilarity(subWords, pt.trigrams, pt.len);
        if (sim >= 0.5) score += Math.round(sim * 15);
      }

      if (kwLower.includes(t)) score += 18;
      if (descLower.includes(t)) score += 12;
      if (hindiDescLower.includes(t)) score += 12;
      if (authorLower.includes(t)) score += 15;
    }

    if (score > 0) {
      // Build snippet
      let snippet = b.hindiDescription || b.description || b.subtitle || b.title;
      if (snippet.length > 160) {
        snippet = snippet.substring(0, 157) + '...';
      }
      scoredItems.push({ book: b, score, snippet });
    }
  }

  // Sort
  if (query.sortBy === 'relevance') {
    scoredItems.sort((a, b) => b.score - a.score);
  } else if (query.sortBy === 'date_desc') {
    scoredItems.sort((a, b) => {
      const da = new Date(a.book.createdAt || 0).getTime();
      const db = new Date(b.book.createdAt || 0).getTime();
      return db - da;
    });
  } else if (query.sortBy === 'pages_desc') {
    scoredItems.sort((a, b) => b.book.currentPages - a.book.currentPages);
  } else if (query.sortBy === 'title_asc') {
    scoredItems.sort((a, b) => a.book.title.localeCompare(b.book.title));
  }

  const total = scoredItems.length;
  const page = Math.max(1, query.page || 1);
  const limit = Math.max(1, Math.min(100, query.limit || 20));
  const offset = (page - 1) * limit;
  const paginated = scoredItems.slice(offset, offset + limit);

  const results: SearchResultItem[] = paginated.map(item => ({
    id: item.book.id,
    title: item.book.title,
    subtitle: item.book.subtitle,
    hindiTitle: item.book.hindiTitle,
    slug: item.book.slug,
    bookType: item.book.bookType,
    theme: item.book.theme,
    status: item.book.status,
    language: item.book.language,
    capacityPages: item.book.capacityPages,
    currentPages: item.book.currentPages,
    coverUrl: item.book.coverUrl,
    authorName: item.book.authorName,
    relevanceScore: item.score,
    snippet: item.snippet
  }));

  const latencyMs = Math.round((performance.now() - start) * 100) / 100;

  return {
    results,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    latencyMs
  };
}

/**
 * Benchmark Search Performance
 */
export function benchmarkSearch(datasetSize = 1000): {
  datasetSize: number;
  iterations: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  avgLatencyMs: number;
  throughputQps: number;
} {
  // Generate sample bilingual books
  const sampleBooks: SearchableBook[] = [];
  const subjectsEn = ['Quantum Computing', 'Artificial Intelligence', 'Vedic Mathematics', 'Renewable Energy', 'Indian History', 'Data Engineering', 'Organic Chemistry', 'Constitutional Law'];
  const subjectsHi = ['क्वांटम संगणन', 'कृत्रिम बुद्धिमत्ता', 'वैदिक गणित', 'नवीकरणीय ऊर्जा', 'भारतीय इतिहास', 'डेटा इंजीनियरिंग', 'कार्बनिक रसायन', 'संवैधानिक विधि'];

  for (let i = 0; i < datasetSize; i++) {
    const idx = i % subjectsEn.length;
    sampleBooks.push({
      id: `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`,
      title: `${subjectsEn[idx]} Volume ${i + 1}: Principles and Applications`,
      subtitle: `A comprehensive academic review of ${subjectsEn[idx]} and modern methodologies`,
      hindiTitle: `${subjectsHi[idx]} भाग ${i + 1}: सिद्धांत और अनुप्रयोग`,
      hindiDescription: `${subjectsHi[idx]} का संपूर्ण अकादमिक शोध एवं विश्लेषण पुस्तक`,
      description: `Exploring key facets of ${subjectsEn[idx]} with verified peer-reviewed chapters`,
      keywords: `${subjectsEn[idx]}, research, academic, ${subjectsHi[idx]}, 2026`,
      slug: `book-${i + 1}`,
      bookType: i % 2 === 0 ? 'common' : 'individual',
      theme: subjectsEn[idx],
      status: 'published',
      language: i % 3 === 0 ? 'hi' : 'en',
      capacityPages: 250,
      currentPages: 120 + (i % 80),
      authorName: `Prof. Scholar ${i % 50}`
    });
  }

  const queries = [
    'Quantum',
    'गणित',
    'कृत्रिम बुद्धिमत्ता',
    'Artificial Intelligence',
    'Vedic',
    'इतिहास',
    'Organic Chemistry',
    'ऊर्जा',
    'Computng', // Intentional typo to test trigram fuzzy
    'सवैधानिक' // Intentional typo in Hindi to test fuzzy
  ];

  const latencies: number[] = [];
  const iterations = 100;

  for (let i = 0; i < iterations; i++) {
    const q = queries[i % queries.length];
    const res = searchBooksInMemory(sampleBooks, {
      q,
      lang: 'all',
      bookType: 'all',
      status: 'published',
      sortBy: 'relevance',
      page: 1,
      limit: 20
    });
    latencies.push(res.latencyMs);
  }

  latencies.sort((a, b) => a - b);
  const p50Ms = latencies[Math.floor(iterations * 0.5)];
  const p95Ms = latencies[Math.floor(iterations * 0.95)];
  const p99Ms = latencies[Math.floor(iterations * 0.99)];
  const sum = latencies.reduce((a, b) => a + b, 0);
  const avgLatencyMs = Math.round((sum / iterations) * 100) / 100;
  const totalSec = sum / 1000;
  const throughputQps = totalSec > 0 ? Math.round(iterations / totalSec) : 10000;

  return {
    datasetSize,
    iterations,
    p50Ms,
    p95Ms,
    p99Ms,
    avgLatencyMs,
    throughputQps
  };
}
