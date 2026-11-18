import { z } from 'zod';
import { AcademicStreamSchema } from './blank-books';

export const PlacementRecommendationRequestSchema = z.object({
  chapterId: z.string().min(1),
  title: z.string().min(1),
  stream: AcademicStreamSchema,
  topicKeywords: z.array(z.string()).default([]),
  language: z.enum(['en', 'hi', 'bilingual']).default('en'),
  targetGeography: z.string().default('India & South Asia'),
  estimatedPages: z.number().int().positive().default(15),
  qrateScore: z.number().min(0).max(100),
});
export type PlacementRecommendationRequest = z.infer<typeof PlacementRecommendationRequestSchema>;

export const SectionAvailabilitySchema = z.object({
  id: z.string(),
  title: z.string(),
  allocatedPages: z.number().int().positive(),
  usedPages: z.number().int(),
  remainingPages: z.number().int(),
  hasSpace: z.boolean(),
});
export type SectionAvailability = z.infer<typeof SectionAvailabilitySchema>;

export const BookPlacementRecommendationSchema = z.object({
  bookId: z.string(),
  title: z.string(),
  theme: z.string(),
  slug: z.string(),
  stream: AcademicStreamSchema,
  language: z.enum(['en', 'hi', 'bilingual']),
  minQrateScore: z.number(),
  authorQrateScore: z.number(),
  capacityPages: z.number(),
  usedPages: z.number(),
  reservedPages: z.number(),
  remainingPages: z.number(),
  percentFull: z.number(),
  acceptanceRatePercent: z.number(),
  priceInr: z.number(),
  priceUsd: z.number(),
  targetGeography: z.string(),
  sections: z.array(SectionAvailabilitySchema),
  isEligible: z.boolean(),
  ineligibilityReasons: z.array(z.string()),
  matchScore: z.number().min(0).max(100),
  matchDetails: z.object({
    streamMatch: z.boolean(),
    keywordMatches: z.array(z.string()),
    languageMatch: z.boolean(),
    geographyMatch: z.boolean(),
  }),
});
export type BookPlacementRecommendation = z.infer<typeof BookPlacementRecommendationSchema>;

export const PlacementReservationStatusSchema = z.enum([
  'pending',
  'confirmed',
  'expired',
  'cancelled',
]);
export type PlacementReservationStatus = z.infer<typeof PlacementReservationStatusSchema>;

export const PlacementReservationSchema = z.object({
  id: z.string(),
  chapterId: z.string(),
  bookId: z.string(),
  sectionId: z.string().optional(),
  userId: z.string(),
  reservedPages: z.number().int().positive(),
  feeInr: z.number().int().positive(),
  feeUsd: z.number().int().positive(),
  status: PlacementReservationStatusSchema,
  createdAt: z.string(),
  expiresAt: z.string(),
  confirmedAt: z.string().optional(),
  paymentOrderId: z.string().optional(),
});
export type PlacementReservation = z.infer<typeof PlacementReservationSchema>;

export const CreatePlacementReservationRequestSchema = z.object({
  chapterId: z.string().min(1),
  bookId: z.string().min(1),
  sectionId: z.string().optional(),
  estimatedPages: z.number().int().positive().default(15),
  qrateScore: z.number().min(0).max(100),
});
export type CreatePlacementReservationRequest = z.infer<typeof CreatePlacementReservationRequestSchema>;

export const ConfirmPlacementReservationRequestSchema = z.object({
  reservationId: z.string().min(1),
  paymentOrderId: z.string().min(1),
});
export type ConfirmPlacementReservationRequest = z.infer<typeof ConfirmPlacementReservationRequestSchema>;

export const IndividualBookTrimSizeSchema = z.enum([
  'royal',
  'crown_quarto',
  'demy',
  'a5',
  'a4',
]);
export type IndividualBookTrimSize = z.infer<typeof IndividualBookTrimSizeSchema>;

export const IndividualBookLayoutTemplateSchema = z.enum([
  'academic-monograph',
  'proceedings-volume',
  'classic-text',
]);
export type IndividualBookLayoutTemplate = z.infer<typeof IndividualBookLayoutTemplateSchema>;

export const CreateIndividualBookRequestSchema = z.object({
  chapterId: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().optional(),
  authorName: z.string().min(1),
  stream: AcademicStreamSchema,
  targetPages: z.number().int().min(40).max(1000).default(150),
  trimSize: IndividualBookTrimSizeSchema.default('royal'),
  layoutTemplateId: IndividualBookLayoutTemplateSchema.default('academic-monograph'),
  language: z.enum(['en', 'hi', 'bilingual']).default('en'),
  description: z.string().optional(),
});
export type CreateIndividualBookRequest = z.infer<typeof CreateIndividualBookRequestSchema>;

export const IndividualBookSchema = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string().optional(),
  slug: z.string(),
  authorId: z.string(),
  authorName: z.string(),
  stream: AcademicStreamSchema,
  targetPages: z.number().int().positive(),
  currentPages: z.number().int().default(0),
  trimSize: IndividualBookTrimSizeSchema,
  layoutTemplateId: IndividualBookLayoutTemplateSchema,
  language: z.enum(['en', 'hi', 'bilingual']),
  description: z.string().optional(),
  status: z.enum(['draft', 'in_production', 'published']).default('draft'),
  initialChapterId: z.string().optional(),
  chapters: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      pages: z.number().int(),
    })
  ).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type IndividualBook = z.infer<typeof IndividualBookSchema>;
