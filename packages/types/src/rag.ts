import { z } from 'zod';

export const RagAccessLevelSchema = z.enum(['free', 'paid']);
export type RagAccessLevel = z.infer<typeof RagAccessLevelSchema>;

export const RagEntityTypeSchema = z.enum(['book', 'chapter', 'article', 'white_paper']);
export type RagEntityType = z.infer<typeof RagEntityTypeSchema>;

export const RagChunkSchema = z.object({
  id: z.string().uuid(),
  entityType: RagEntityTypeSchema.default('chapter'),
  entityId: z.string().uuid(),
  bookId: z.string().uuid(),
  bookTitle: z.string().min(1),
  chapterId: z.string().uuid().optional(),
  chapterTitle: z.string().optional(),
  authorId: z.string().uuid(),
  authorName: z.string().min(1),
  language: z.string().default('en'),
  chunkIndex: z.number().int().nonnegative(),
  pageNumber: z.number().int().positive().optional(),
  sectionTitle: z.string().optional(),
  content: z.string().min(1),
  contextHeader: z.string().min(1),
  fullText: z.string().min(1),
  accessLevel: RagAccessLevelSchema.default('free'),
  aiOptIn: z.boolean().default(true),
  embedding: z.array(z.number()).optional(),
  sparseWeights: z.record(z.number()).optional(),
  createdAt: z.union([z.date(), z.string()]).optional(),
});
export type RagChunk = z.infer<typeof RagChunkSchema>;

export const RagQuerySchema = z.object({
  query: z.string().min(1),
  language: z.string().optional(),
  bookIds: z.array(z.string().uuid()).optional(),
  authorIds: z.array(z.string().uuid()).optional(),
  isMember: z.boolean().optional().default(false),
  accessLevel: z.enum(['free', 'paid', 'all']).optional().default('all'),
  limit: z.number().int().positive().optional().default(5),
  minScore: z.number().min(0).optional().default(0.005),
  rrfK: z.number().int().positive().optional().default(60),
  denseWeight: z.number().min(0).max(1).optional().default(0.5),
  sparseWeight: z.number().min(0).max(1).optional().default(0.5),
});

export interface RagQuery {
  query: string;
  language?: string;
  bookIds?: string[];
  authorIds?: string[];
  isMember?: boolean;
  accessLevel?: 'free' | 'paid' | 'all';
  limit?: number;
  minScore?: number;
  rrfK?: number;
  denseWeight?: number;
  sparseWeight?: number;
}

export const RagCitationSchema = z.object({
  chunkId: z.string().uuid(),
  bookId: z.string().uuid(),
  bookTitle: z.string(),
  chapterId: z.string().uuid().optional(),
  chapterTitle: z.string().optional(),
  authorName: z.string(),
  pageNumber: z.number().int().positive().optional(),
  sectionTitle: z.string().optional(),
  snippet: z.string(),
  score: z.number(),
  denseRank: z.number().int().positive().optional(),
  sparseRank: z.number().int().positive().optional(),
  accessLevel: RagAccessLevelSchema,
});
export type RagCitation = z.infer<typeof RagCitationSchema>;

export const RagRetrievalResponseSchema = z.object({
  query: z.string(),
  citations: z.array(RagCitationSchema),
  totalMatches: z.number().int().nonnegative(),
  processingTimeMs: z.number().nonnegative(),
  isMember: z.boolean(),
  evalPassed: z.boolean().optional(),
});
export type RagRetrievalResponse = z.infer<typeof RagRetrievalResponseSchema>;

export const RagEvalPairSchema = z.object({
  id: z.string(),
  query: z.string().min(1),
  expectedBookId: z.string(),
  expectedKeywords: z.array(z.string()),
  language: z.enum(['en', 'hi']),
  category: z.string().optional(),
});
export type RagEvalPair = z.infer<typeof RagEvalPairSchema>;

export const RagEvalReportSchema = z.object({
  totalQueries: z.number().int().nonnegative(),
  hitsAt1: z.number().int().nonnegative(),
  hitsAt3: z.number().int().nonnegative(),
  hitsAt5: z.number().int().nonnegative(),
  recallAt1: z.number().min(0).max(1),
  recallAt3: z.number().min(0).max(1),
  recallAt5: z.number().min(0).max(1),
  mrr: z.number().min(0).max(1),
  passed: z.boolean(), // recallAt5 >= 0.8
  targetThreshold: z.number().default(0.8),
  timestamp: z.string(),
});
export type RagEvalReport = z.infer<typeof RagEvalReportSchema>;
