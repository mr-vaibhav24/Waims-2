import { z } from 'zod';

export const ProjectStatusSchema = z.enum([
  'draft',
  'in_progress',
  'review',
  'completed',
  'archived',
]);
export type ProjectStatus = z.infer<typeof ProjectStatusSchema>;

export const CreateProjectInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(300),
  description: z.string().trim().max(2000).optional(),
  theme: z.string().trim().max(80).optional(),
  language: z.string().trim().min(2).max(10).optional().default('en'),
  targetWordCount: z.number().int().min(0).max(1_000_000).optional(),
});
export type CreateProjectInput = z.input<typeof CreateProjectInputSchema>;

export const UpdateProjectInputSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  description: z.string().trim().max(2000).optional(),
  theme: z.string().trim().max(80).optional(),
  language: z.string().trim().min(2).max(10).optional(),
  status: ProjectStatusSchema.optional(),
  targetWordCount: z.number().int().min(0).max(1_000_000).optional(),
});
export type UpdateProjectInput = z.infer<typeof UpdateProjectInputSchema>;

export const AuthorProjectSchema = z.object({
  id: z.string().min(1),
  ownerId: z.string().min(1),
  title: z.string(),
  description: z.string().optional(),
  theme: z.string().optional(),
  language: z.string(),
  targetWordCount: z.number().int().optional(),
  currentWordCount: z.number().int().default(0),
  chapterCount: z.number().int().default(0),
  status: ProjectStatusSchema.default('draft'),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  deletedAt: z.string().datetime().nullable().default(null),
});
export type AuthorProject = z.infer<typeof AuthorProjectSchema>;

export const AuthorProjectsListResponseSchema = z.object({
  projects: z.array(AuthorProjectSchema),
  total: z.number().int().min(0),
});
export type AuthorProjectsListResponse = z.infer<typeof AuthorProjectsListResponseSchema>;
