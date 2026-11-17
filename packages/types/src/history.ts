import { z } from 'zod';

export const SnapshotTriggerSchema = z.enum([
  'timer',
  'manual',
  'ai_accept',
  'admin_edit',
  'restore',
]);

export type SnapshotTrigger = z.infer<typeof SnapshotTriggerSchema>;

export const DocumentEntityTypeSchema = z.enum(['chapter', 'article', 'book']);
export type DocumentEntityType = z.infer<typeof DocumentEntityTypeSchema>;

export const DocumentSnapshotSchema = z.object({
  id: z.string().uuid(),
  documentId: z.string(),
  entityType: DocumentEntityTypeSchema.default('chapter'),
  version: z.number().int().positive(),
  trigger: SnapshotTriggerSchema,
  title: z.string().optional(),
  contentJson: z.union([z.record(z.unknown()), z.string()]),
  contentText: z.string(),
  wordCount: z.number().int().nonnegative(),
  characterCount: z.number().int().nonnegative(),
  authorId: z.string(),
  authorName: z.string(),
  authorRole: z.string(),
  metadata: z.record(z.unknown()).optional(),
  createdAt: z.string(),
});

export type DocumentSnapshot = z.infer<typeof DocumentSnapshotSchema>;

export const DiffChunkSchema = z.object({
  type: z.enum(['added', 'removed', 'unchanged']),
  text: z.string(),
});

export type DiffChunk = z.infer<typeof DiffChunkSchema>;

export const DocumentDiffResponseSchema = z.object({
  documentId: z.string(),
  fromSnapshotId: z.string().uuid(),
  toSnapshotId: z.string().uuid(),
  fromVersion: z.number().int(),
  toVersion: z.number().int(),
  additionsCount: z.number().int().nonnegative(),
  deletionsCount: z.number().int().nonnegative(),
  chunks: z.array(DiffChunkSchema),
});

export type DocumentDiffResponse = z.infer<typeof DocumentDiffResponseSchema>;

export const CreateSnapshotRequestSchema = z.object({
  trigger: SnapshotTriggerSchema.default('manual'),
  title: z.string().optional(),
  contentJson: z.union([z.record(z.unknown()), z.string()]),
  contentText: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type CreateSnapshotRequest = z.infer<typeof CreateSnapshotRequestSchema>;

export const RestoreSnapshotRequestSchema = z.object({
  snapshotId: z.string().uuid(),
  reason: z.string().optional(),
});

export type RestoreSnapshotRequest = z.infer<typeof RestoreSnapshotRequestSchema>;

export const AutosaveStatusSchema = z.enum([
  'saved',
  'saving',
  'unsaved',
  'offline',
  'error',
]);

export type AutosaveStatus = z.infer<typeof AutosaveStatusSchema>;
