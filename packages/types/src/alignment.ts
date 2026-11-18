import { z } from 'zod';

export const WordTimingSchema = z.object({
  pageId: z.string(),
  sentenceId: z.string(),
  wordIndex: z.number().int().nonnegative(),
  word: z.string(),
  start: z.number().nonnegative(),
  end: z.number().nonnegative(),
});
export type WordTiming = z.infer<typeof WordTimingSchema>;

export const SentenceTimingSchema = z.object({
  pageId: z.string(),
  sentenceId: z.string(),
  text: z.string(),
  start: z.number().nonnegative(),
  end: z.number().nonnegative(),
  words: z.array(WordTimingSchema),
});
export type SentenceTiming = z.infer<typeof SentenceTimingSchema>;

export const ChapterAlignmentResultSchema = z.object({
  chapterId: z.string(),
  totalDurationSeconds: z.number().nonnegative(),
  qualityScore: z.number().min(0).max(1),
  flaggedForReview: z.boolean(),
  reviewReasons: z.array(z.string()),
  sentences: z.array(SentenceTimingSchema),
});
export type ChapterAlignmentResult = z.infer<typeof ChapterAlignmentResultSchema>;

export const QualityReportSchema = z.object({
  qualityScore: z.number().min(0).max(1),
  passed: z.boolean(),
  flaggedForReview: z.boolean(),
  medianWordErrorMs: z.number().nullable().optional(),
  issues: z.array(z.string()),
  recommendation: z.string(),
});
export type QualityReport = z.infer<typeof QualityReportSchema>;

export const TextNodeInputSchema = z.object({
  pageId: z.string(),
  sentenceId: z.string(),
  text: z.string(),
});
export type TextNodeInput = z.infer<typeof TextNodeInputSchema>;

export const ChapterAlignmentRequestSchema = z.object({
  chapterId: z.string(),
  bookId: z.string(),
  textNodes: z.array(TextNodeInputSchema).min(1),
  audioDurationSeconds: z.number().positive(),
  hasDisclosureClip: z.boolean().default(false),
  language: z.enum(['en', 'hi']).default('en'),
});
export type ChapterAlignmentRequest = z.infer<typeof ChapterAlignmentRequestSchema>;

