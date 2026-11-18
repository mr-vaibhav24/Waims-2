import { z } from 'zod';

export const MAX_LINKEDIN_POST_CHARS = 3000;

export const LinkedInLanguageSchema = z.enum(['en', 'hi', 'bilingual']);
export type LinkedInLanguage = z.infer<typeof LinkedInLanguageSchema>;

export const LinkedInPostToneSchema = z.enum(['scholarly', 'accessible', 'milestone']);
export type LinkedInPostTone = z.infer<typeof LinkedInPostToneSchema>;

export const LinkedInPostStatusSchema = z.enum(['draft', 'shared']);
export type LinkedInPostStatus = z.infer<typeof LinkedInPostStatusSchema>;

export const PublicationSlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(140)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i, 'Publication slug must be URL-safe alphanumeric with hyphens');

export const LinkedInPostVariantSchema = z.object({
  variantIndex: z.number().int().min(1).max(3),
  tone: LinkedInPostToneSchema,
  hook: z.string().trim().min(5).max(400),
  summary: z.string().trim().min(10).max(2000),
  pdpUrl: z.string().url(),
  hashtags: z.array(z.string().trim().regex(/^#[\p{L}\p{N}_]{2,40}$/u)).min(1).max(8),
  fullText: z.string().trim().min(10).max(MAX_LINKEDIN_POST_CHARS),
  charCount: z.number().int().min(10).max(MAX_LINKEDIN_POST_CHARS)
});
export type LinkedInPostVariant = z.infer<typeof LinkedInPostVariantSchema>;

export const GenerateLinkedInPostInputSchema = z.object({
  publicationId: z.string().trim().min(1).max(120),
  publicationSlug: PublicationSlugSchema,
  title: z.string().trim().min(2).max(240),
  hindiTitle: z.string().trim().min(1).max(240).optional(),
  summary: z.string().trim().min(10).max(3000),
  authorName: z.string().trim().min(2).max(140),
  authorDesignation: z.string().trim().max(160).optional(),
  institution: z.string().trim().max(180).optional(),
  language: LinkedInLanguageSchema.default('en'),
  qrateGrade: z.enum(['A+', 'A', 'B+', 'B', 'C', 'D']).optional(),
  qrateScore: z.number().min(0).max(100).optional(),
  qrateConfirmed: z.boolean().default(false),
  accentHex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
});
export type GenerateLinkedInPostInput = z.infer<typeof GenerateLinkedInPostInputSchema>;

export const UpdateLinkedInPostInputSchema = z.object({
  selectedVariantIndex: z.number().int().min(1).max(3).optional(),
  editedText: z.string().trim().min(10).max(MAX_LINKEDIN_POST_CHARS)
});
export type UpdateLinkedInPostInput = z.infer<typeof UpdateLinkedInPostInputSchema>;

export const MarkLinkedInSharedInputSchema = z.object({
  selectedVariantIndex: z.number().int().min(1).max(3).optional(),
  note: z.string().trim().max(400).optional()
});
export type MarkLinkedInSharedInput = z.infer<typeof MarkLinkedInSharedInputSchema>;

export const LinkedInPostDraftSchema = z.object({
  id: z.string(),
  authorId: z.string(),
  publicationId: z.string(),
  publicationSlug: PublicationSlugSchema,
  title: z.string(),
  hindiTitle: z.string().optional(),
  authorName: z.string(),
  authorDesignation: z.string().optional(),
  institution: z.string().optional(),
  language: LinkedInLanguageSchema,
  pdpUrl: z.string().url(),
  shareOffsiteUrl: z.string().url(),
  shareCardPath: z.string(),
  qrateGrade: z.enum(['A+', 'A', 'B+', 'B', 'C', 'D']).optional(),
  qrateScore: z.number().min(0).max(100).optional(),
  qrateConfirmed: z.boolean(),
  accentHex: z.string().optional(),
  variants: z.array(LinkedInPostVariantSchema).min(2).max(3),
  selectedVariantIndex: z.number().int().min(1).max(3),
  editedText: z.string().max(MAX_LINKEDIN_POST_CHARS),
  status: LinkedInPostStatusSchema,
  checkpointCompleted: z.boolean(),
  sharedAt: z.string().datetime().optional(),
  shareNote: z.string().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});
export type LinkedInPostDraft = z.infer<typeof LinkedInPostDraftSchema>;
