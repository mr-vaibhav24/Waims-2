import { z } from 'zod';

export const AcademicStreamSchema = z.enum([
  'engineering_technology',
  'medical_health',
  'pure_applied_sciences',
  'humanities_social_sciences',
  'management_commerce',
  'interdisciplinary',
]);
export type AcademicStream = z.infer<typeof AcademicStreamSchema>;

export const BlankBookStatusSchema = z.enum(['open', 'full', 'launched']);
export type BlankBookStatus = z.infer<typeof BlankBookStatusSchema>;

export const BookSectionSchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  description: z.string().optional(),
  allocatedPages: z.number().int().positive(),
  usedPages: z.number().int().default(0),
  acceptedChapterIds: z.array(z.string()).default([]),
});
export type BookSection = z.infer<typeof BookSectionSchema>;

export const CreateBookSectionInputSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1),
  description: z.string().optional(),
  allocatedPages: z.number().int().positive(),
  usedPages: z.number().int().default(0).optional(),
  acceptedChapterIds: z.array(z.string()).default([]).optional(),
});
export type CreateBookSectionInput = z.infer<typeof CreateBookSectionInputSchema>;

export const BookIntroPageSchema = z.object({
  scopeCoverage: z.string().min(1),
  promotes: z.string().min(1),
  includes: z.string().min(1),
  callForChapters: z.string().optional(),
});
export type BookIntroPage = z.infer<typeof BookIntroPageSchema>;

export const BlankBookSchema = z.object({
  id: z.string(),
  theme: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().optional(),
  slug: z.string().min(1),
  stream: AcademicStreamSchema,
  language: z.enum(['en', 'hi', 'bilingual']).default('en'),
  capacityPages: z.number().int().positive().default(300),
  usedPages: z.number().int().default(0),
  reservedPages: z.number().int().default(0),
  remainingPages: z.number().int().default(300),
  percentFull: z.number().min(0).max(100).default(0),
  minQrateScore: z.number().min(0).max(100).default(70),
  targetGeography: z.string().default('India & South Asia'),
  priceInr: z.number().int().positive().default(4999),
  priceUsd: z.number().int().positive().default(99),
  introPage: BookIntroPageSchema,
  sections: z.array(BookSectionSchema).default([]),
  status: BlankBookStatusSchema.default('open'),
  totalSubmissionsReceived: z.number().int().default(0),
  totalSubmissionsAccepted: z.number().int().default(0),
  totalSubmissionsRejected: z.number().int().default(0),
  acceptanceRatePercent: z.number().min(0).max(100).default(0),
  coverImageUrl: z.string().optional(),
  isbn: z.string().optional(),
  eventLaunchId: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  launchedAt: z.string().optional(),
});
export type BlankBook = z.infer<typeof BlankBookSchema>;

export const CreateBlankBookRequestSchema = z.object({
  theme: z.string().min(2).max(150),
  title: z.string().min(3).max(250),
  subtitle: z.string().max(300).optional(),
  slug: z.string().regex(/^[a-z0-9-]+$/).optional(),
  stream: AcademicStreamSchema,
  language: z.enum(['en', 'hi', 'bilingual']).default('en'),
  capacityPages: z.number().int().min(50).max(1000).default(300),
  minQrateScore: z.number().min(0).max(100).default(70),
  targetGeography: z.string().max(100).default('India & South Asia'),
  priceInr: z.number().int().positive().default(4999),
  priceUsd: z.number().int().positive().default(99),
  introPage: BookIntroPageSchema,
  sections: z.array(CreateBookSectionInputSchema).min(1).default([]),
  coverImageUrl: z.string().optional(),
  isbn: z.string().optional(),
  eventLaunchId: z.string().optional(),
});
export type CreateBlankBookRequest = z.infer<typeof CreateBlankBookRequestSchema>;

export const UpdateBlankBookRequestSchema = CreateBlankBookRequestSchema.partial().extend({
  status: BlankBookStatusSchema.optional(),
});
export type UpdateBlankBookRequest = z.infer<typeof UpdateBlankBookRequestSchema>;

export const ChapterPlacementRequestSchema = z.object({
  chapterId: z.string(),
  chapterTitle: z.string(),
  pageCount: z.number().int().positive(),
  qrateScore: z.number().min(0).max(100),
  sectionId: z.string().optional(),
});
export type ChapterPlacementRequest = z.infer<typeof ChapterPlacementRequestSchema>;

export const BookPlacementEligibilitySchema = z.object({
  bookId: z.string(),
  eligible: z.boolean(),
  reasons: z.array(z.string()),
  remainingPages: z.number(),
  minQrateRequired: z.number(),
  priceInr: z.number(),
  priceUsd: z.number(),
});
export type BookPlacementEligibility = z.infer<typeof BookPlacementEligibilitySchema>;
