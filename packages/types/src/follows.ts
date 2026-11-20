import { z } from 'zod';

export const FollowTargetTypeSchema = z.enum(['author', 'institution', 'user']);
export type FollowTargetType = z.infer<typeof FollowTargetTypeSchema>;

export const FollowActionInputSchema = z.object({
  targetId: z.string().trim().min(1, 'Target ID is required'),
  targetType: FollowTargetTypeSchema.optional().default('author'),
});
export type FollowActionInput = z.infer<typeof FollowActionInputSchema>;

export const FollowStatusSchema = z.object({
  targetId: z.string().min(1),
  isFollowing: z.boolean(),
  followerCount: z.number().int().min(0),
  targetType: FollowTargetTypeSchema.optional(),
});
export type FollowStatus = z.infer<typeof FollowStatusSchema>;

export const FollowRecordSchema = z.object({
  id: z.string().min(1),
  followerId: z.string().min(1),
  targetId: z.string().min(1),
  targetType: FollowTargetTypeSchema,
  followedAt: z.string().datetime(),
});
export type FollowRecord = z.infer<typeof FollowRecordSchema>;

export const FollowsListResponseSchema = z.object({
  items: z.array(FollowRecordSchema),
  total: z.number().int().min(0),
  page: z.number().int().min(1),
  limit: z.number().int().min(1),
  hasMore: z.boolean(),
});
export type FollowsListResponse = z.infer<typeof FollowsListResponseSchema>;
