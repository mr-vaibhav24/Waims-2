import { z } from 'zod';

export const RecommendationTypeSchema = z.enum([
  'more_like_this',
  'co_author',
  'for_you',
  'editorial',
  'trending',
]);
export type RecommendationType = z.infer<typeof RecommendationTypeSchema>;

export const RecommendationItemSchema = z.object({
  bookId: z.string(),
  title: z.string(),
  subtitle: z.string().optional(),
  authorId: z.string(),
  authorName: z.string(),
  theme: z.string().optional(),
  coverUrl: z.string().optional(),
  score: z.number().min(0).max(1),
  reason: z.string(),
  recType: RecommendationTypeSchema,
  isEditorial: z.boolean().default(false),
});
export type RecommendationItem = z.infer<typeof RecommendationItemSchema>;

export const RecommendationFeedRequestSchema = z.object({
  userId: z.string().optional(),
  bookId: z.string().optional(),
  limit: z.number().int().positive().max(50).default(6).optional(),
  variant: z.enum(['variant_A', 'variant_B', 'auto']).default('auto').optional(),
  includeEditorial: z.boolean().default(true).optional(),
  dpdpConsent: z.boolean().default(true).optional(),
});
export type RecommendationFeedRequest = z.infer<typeof RecommendationFeedRequestSchema>;

export const RecommendationFeedResponseSchema = z.object({
  items: z.array(RecommendationItemSchema),
  variant: z.enum(['variant_A', 'variant_B']),
  algorithm: z.string(),
  isColdStart: z.boolean(),
  total: z.number().int().nonnegative(),
});
export type RecommendationFeedResponse = z.infer<typeof RecommendationFeedResponseSchema>;

export const RecommendationTrackingEventSchema = z.object({
  eventType: z.enum(['impression', 'click']),
  userId: z.string().optional(),
  bookId: z.string(),
  variant: z.enum(['variant_A', 'variant_B']),
  position: z.number().int().nonnegative(),
  timestamp: z.string().datetime().optional(),
});
export type RecommendationTrackingEvent = z.infer<typeof RecommendationTrackingEventSchema>;

export const VariantStatsSchema = z.object({
  impressions: z.number().int().nonnegative(),
  clicks: z.number().int().nonnegative(),
  ctr: z.number().min(0).max(1),
});
export type VariantStats = z.infer<typeof VariantStatsSchema>;

export const RecommendationStatsResponseSchema = z.object({
  variantA: VariantStatsSchema,
  variantB: VariantStatsSchema,
  totalEvents: z.number().int().nonnegative(),
  topRecommendedBooks: z.array(
    z.object({
      bookId: z.string(),
      title: z.string(),
      count: z.number().int().nonnegative(),
    })
  ),
});
export type RecommendationStatsResponse = z.infer<typeof RecommendationStatsResponseSchema>;
