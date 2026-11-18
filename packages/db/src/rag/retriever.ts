import type {
  RagChunk,
  RagQuery,
  RagCitation,
  RagRetrievalResponse,
} from '@waims/types';
import {
  computeDenseEmbedding,
  computeSparseWeights,
  cosineSimilarity,
  sparseLexicalSimilarity,
} from './bge_m3_embeddings';

/**
 * Extracts a concise, informative snippet around matching query tokens.
 */
function extractSnippet(text: string, query: string, maxLen: number = 240): string {
  const clean = text.replace(/\[(?:Book|पुस्तक):[^\]]+\]\s*/g, '').trim();
  const queryTerms = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);

  let bestIndex = -1;
  for (const term of queryTerms) {
    const idx = clean.toLowerCase().indexOf(term);
    if (idx !== -1) {
      bestIndex = idx;
      break;
    }
  }

  if (bestIndex === -1) {
    return clean.length <= maxLen ? clean : `${clean.slice(0, maxLen)}...`;
  }

  const start = Math.max(0, bestIndex - 60);
  const end = Math.min(clean.length, start + maxLen);
  let snippet = clean.slice(start, end).trim();

  if (start > 0) snippet = `...${snippet}`;
  if (end < clean.length) snippet = `${snippet}...`;
  return snippet;
}

/**
 * In-memory / storage abstraction for RAG index chunks.
 */
export class RagIndexStore {
  private chunks: Map<string, RagChunk> = new Map();

  /**
   * Adds or updates a chunk in the index.
   * STRICT OPT-IN RULE: Works with aiOptIn = false are rejected immediately from the index.
   */
  public indexChunk(chunk: RagChunk): boolean {
    if (chunk.aiOptIn === false) {
      // Opted-out work: reject from index
      this.chunks.delete(chunk.id);
      return false;
    }

    // Precompute embeddings and lexical weights if not already present
    if (!chunk.embedding || chunk.embedding.length === 0) {
      chunk.embedding = computeDenseEmbedding(chunk.fullText);
    }
    if (!chunk.sparseWeights || Object.keys(chunk.sparseWeights).length === 0) {
      chunk.sparseWeights = computeSparseWeights(chunk.fullText);
    }

    this.chunks.set(chunk.id, chunk);
    return true;
  }

  /**
   * Bulk indexes multiple chunks, returning count of indexed items.
   */
  public bulkIndexChunks(chunks: RagChunk[]): number {
    let indexed = 0;
    for (const c of chunks) {
      if (this.indexChunk(c)) {
        indexed++;
      }
    }
    return indexed;
  }

  /**
   * Deletes all chunks for a specific entity or book (e.g. when an author opts out).
   */
  public deleteByBookId(bookId: string): number {
    let deleted = 0;
    for (const [id, chunk] of this.chunks.entries()) {
      if (chunk.bookId === bookId) {
        this.chunks.delete(id);
        deleted++;
      }
    }
    return deleted;
  }

  public get(id: string): RagChunk | undefined {
    return this.chunks.get(id);
  }

  public getAll(): RagChunk[] {
    return Array.from(this.chunks.values());
  }

  public count(): number {
    return this.chunks.size;
  }

  public clear(): void {
    this.chunks.clear();
  }
}

/**
 * Hybrid RAG Retriever with Reciprocal Rank Fusion (RRF k=60).
 */
export class RagHybridRetriever {
  constructor(private store: RagIndexStore = new RagIndexStore()) {}

  public getStore(): RagIndexStore {
    return this.store;
  }

  /**
   * Executes hybrid retrieval combining dense vector search and sparse BM25 scoring.
   */
  public retrieve(params: RagQuery): RagRetrievalResponse {
    const startTime = Date.now();
    const {
      query,
      language,
      bookIds,
      authorIds,
      isMember = false,
      accessLevel = 'all',
      limit = 5,
      minScore = 0.005,
      rrfK = 60,
      denseWeight = 0.5,
      sparseWeight = 0.5,
    } = params;

    const allChunks = this.store.getAll();

    // 1. Hard filters: Opt-in, book/author constraints, and OWASP A01 access control
    const candidates = allChunks.filter(c => {
      // Opt-in filter: opted-out works must NEVER be returned
      if (c.aiOptIn === false) return false;

      // Book ID filter
      if (bookIds && bookIds.length > 0 && !bookIds.includes(c.bookId)) {
        return false;
      }

      // Author ID filter
      if (authorIds && authorIds.length > 0 && !authorIds.includes(c.authorId)) {
        return false;
      }

      // Language filter
      if (language && c.language !== language) {
        return false;
      }

      // OWASP A01 Access Control:
      // If content is paid and requester is NOT a verified member, deny retrieval.
      if (c.accessLevel === 'paid') {
        if (!isMember) {
          return false;
        }
        if (accessLevel === 'free') {
          return false;
        }
      }

      if (accessLevel === 'paid' && c.accessLevel !== 'paid') {
        return false;
      }

      return true;
    });

    if (candidates.length === 0) {
      return {
        query,
        citations: [],
        totalMatches: 0,
        processingTimeMs: Date.now() - startTime,
        isMember,
      };
    }

    // 2. Dense semantic similarity
    const queryDenseVec = computeDenseEmbedding(query);
    const denseScores = candidates.map(c => ({
      chunk: c,
      score: cosineSimilarity(queryDenseVec, c.embedding || []),
    }));

    // Sort by dense score descending
    denseScores.sort((a, b) => b.score - a.score);
    const denseRankMap = new Map<string, number>();
    denseScores.forEach((item, idx) => {
      denseRankMap.set(item.chunk.id, idx + 1);
    });

    // 3. Sparse lexical similarity (BM25 style weights)
    const querySparseWeights = computeSparseWeights(query);
    const sparseScores = candidates.map(c => ({
      chunk: c,
      score: sparseLexicalSimilarity(querySparseWeights, c.sparseWeights || {}),
    }));

    // Sort by sparse score descending
    sparseScores.sort((a, b) => b.score - a.score);
    const sparseRankMap = new Map<string, number>();
    sparseScores.forEach((item, idx) => {
      sparseRankMap.set(item.chunk.id, idx + 1);
    });

    // 4. Reciprocal Rank Fusion (RRF k=60)
    // RRF(c) = (w_dense / (k + rank_dense)) + (w_sparse / (k + rank_sparse))
    const fusedResults = candidates.map(c => {
      const dRank = denseRankMap.get(c.id) || candidates.length;
      const sRank = sparseRankMap.get(c.id) || candidates.length;

      const rrfDense = denseWeight / (rrfK + dRank);
      const rrfSparse = sparseWeight / (rrfK + sRank);
      const rrfScore = rrfDense + rrfSparse;

      return {
        chunk: c,
        score: rrfScore,
        denseRank: dRank,
        sparseRank: sRank,
      };
    });

    // Sort by RRF score descending
    fusedResults.sort((a, b) => b.score - a.score);

    // 5. Generate citations
    const filteredResults = fusedResults.filter(r => r.score >= minScore);
    const topResults = filteredResults.slice(0, limit);

    const citations: RagCitation[] = topResults.map(r => {
      const c = r.chunk;
      const snippet = extractSnippet(c.content, query);

      return {
        chunkId: c.id,
        bookId: c.bookId,
        bookTitle: c.bookTitle,
        chapterId: c.chapterId,
        chapterTitle: c.chapterTitle,
        authorName: c.authorName,
        pageNumber: c.pageNumber,
        sectionTitle: c.sectionTitle,
        snippet,
        score: parseFloat(r.score.toFixed(5)),
        denseRank: r.denseRank,
        sparseRank: r.sparseRank,
        accessLevel: c.accessLevel,
      };
    });

    return {
      query,
      citations,
      totalMatches: filteredResults.length,
      processingTimeMs: Date.now() - startTime,
      isMember,
    };
  }
}

