import { z } from 'zod';

export const LanguageCodeSchema = z.enum(['en', 'hi']);
export type LanguageCode = z.infer<typeof LanguageCodeSchema>;

export const ProtectedBlockTypeSchema = z.enum([
  'latex_inline',
  'latex_block',
  'markdown_code',
  'citation',
  'html_tag',
]);
export type ProtectedBlockType = z.infer<typeof ProtectedBlockTypeSchema>;

export const ProtectedBlockSchema = z.object({
  placeholder: z.string(),
  raw: z.string(),
  type: ProtectedBlockTypeSchema,
});
export type ProtectedBlock = z.infer<typeof ProtectedBlockSchema>;

export const TranslationSegmentStatusSchema = z.enum([
  'pending',
  'accepted',
  'edited',
  'rejected',
]);
export type TranslationSegmentStatus = z.infer<typeof TranslationSegmentStatusSchema>;

export const TranslationSegmentSchema = z.object({
  id: z.string(),
  index: z.number().int().nonnegative(),
  originalText: z.string(),
  translatedText: z.string(),
  editedText: z.string().optional(),
  status: TranslationSegmentStatusSchema.default('pending'),
  protectedBlocks: z.array(ProtectedBlockSchema).default([]),
});
export type TranslationSegment = z.infer<typeof TranslationSegmentSchema>;

export const TranslationJobStatusSchema = z.enum([
  'pending',
  'translating',
  'review_required',
  'approved',
  'rejected',
  'completed',
  'failed',
]);
export type TranslationJobStatus = z.infer<typeof TranslationJobStatusSchema>;

export const TranslationJobSchema = z.object({
  id: z.string(),
  parentBookId: z.string(),
  sourceLanguage: LanguageCodeSchema,
  targetLanguage: LanguageCodeSchema,
  title: z.string(),
  segments: z.array(TranslationSegmentSchema),
  status: TranslationJobStatusSchema,
  totalSegments: z.number().int().nonnegative(),
  reviewedSegments: z.number().int().nonnegative(),
  targetEditionId: z.string().optional(),
  reviewerNotes: z.string().optional(),
  reviewedBy: z.string().optional(),
  reviewedAt: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type TranslationJob = z.infer<typeof TranslationJobSchema>;

export const CreateTranslationJobRequestSchema = z.object({
  parentBookId: z.string(),
  sourceLanguage: LanguageCodeSchema,
  targetLanguage: LanguageCodeSchema,
  title: z.string(),
  content: z.string().min(1, 'Content cannot be empty'),
});
export type CreateTranslationJobRequest = z.infer<typeof CreateTranslationJobRequestSchema>;

export const UpdateTranslationSegmentRequestSchema = z.object({
  segmentId: z.string(),
  status: TranslationSegmentStatusSchema,
  editedText: z.string().optional(),
});
export type UpdateTranslationSegmentRequest = z.infer<typeof UpdateTranslationSegmentRequestSchema>;

export const EditionLinkingSchema = z.object({
  parentBookId: z.string(),
  childEditionId: z.string(),
  relationship: z.literal('translation'),
  sourceLanguage: LanguageCodeSchema,
  targetLanguage: LanguageCodeSchema,
  title: z.string(),
  isbn: z.string().optional(),
  doi: z.string().optional(),
  publishedYear: z.number().int().optional(),
  status: z.enum(['draft', 'in_review', 'published']),
  linkedAt: z.string(),
});
export type EditionLinking = z.infer<typeof EditionLinkingSchema>;

export const LinkEditionRequestSchema = z.object({
  parentBookId: z.string(),
  childEditionId: z.string(),
  sourceLanguage: LanguageCodeSchema,
  targetLanguage: LanguageCodeSchema,
  title: z.string(),
  isbn: z.string().optional(),
  doi: z.string().optional(),
  publishedYear: z.number().int().optional(),
});
export type LinkEditionRequest = z.infer<typeof LinkEditionRequestSchema>;
