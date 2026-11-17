import { z } from 'zod';

/**
 * Matched passage range within the inspected document.
 */
export const MatchedPassageSchema = z.object({
  sourceId: z.string(),
  sourceTitle: z.string(),
  sourceAuthor: z.string().optional(),
  startOffset: z.number().int().nonnegative(),
  endOffset: z.number().int().nonnegative(),
  matchedText: z.string(),
  sourceMatchedText: z.string().optional(),
  similarityScore: z.number().min(0).max(1),
  matchType: z.enum(['exact', 'paraphrase', 'quoted']),
});
export type MatchedPassage = z.infer<typeof MatchedPassageSchema>;

/**
 * Attributed source document summary.
 */
export const SimilaritySourceSchema = z.object({
  sourceId: z.string(),
  title: z.string(),
  author: z.string().optional(),
  url: z.string().optional(),
  matchPercentage: z.number().min(0).max(100),
  passagesCount: z.number().int().nonnegative(),
  isInternalCorpus: z.boolean().default(true),
});
export type SimilaritySource = z.infer<typeof SimilaritySourceSchema>;

/**
 * Complete Similarity / Plagiarism Inspection Report.
 */
export const SimilarityReportSchema = z.object({
  reportId: z.string().uuid(),
  documentId: z.string(),
  documentTitle: z.string(),
  authorId: z.string().optional(),
  checkedAt: z.string(),
  totalWords: z.number().int().nonnegative(),
  matchedWords: z.number().int().nonnegative(),
  overallSimilarityPct: z.number().min(0).max(100),
  severity: z.enum(['clean', 'low', 'moderate', 'high']),
  summary: z.string(),
  sources: z.array(SimilaritySourceSchema),
  matchedPassages: z.array(MatchedPassageSchema),
  engine: z.object({
    winnowingWindow: z.number().default(10),
    kgramSize: z.number().default(20),
    embeddingModel: z.string().default('BGE-M3'),
    corpusSizeChecked: z.number().int().nonnegative(),
  }),
});
export type SimilarityReport = z.infer<typeof SimilarityReportSchema>;
