import { z } from 'zod';

export const STUDIO_DRAFT_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const STUDIO_DRAFT_MAX_CHAPTERS = 200;

export const StudioWritingFontSchema = z.enum(['serif', 'sans', 'hand', 'hand2', 'hand3']);
export type StudioWritingFont = z.infer<typeof StudioWritingFontSchema>;

export const StudioInkColorSchema = z.enum(['black', 'blue', 'red']);
export type StudioInkColor = z.infer<typeof StudioInkColorSchema>;

export const StudioDraftChapterSchema = z.object({
  id: z.string().min(1).max(128),
  title: z.string().max(300),
  html: z.string(),
  tiptapDoc: z.unknown().optional(),
});
export type StudioDraftChapter = z.infer<typeof StudioDraftChapterSchema>;

export const SaveStudioDraftRequestSchema = z.object({
  title: z.string().max(300).default(''),
  chapters: z.array(StudioDraftChapterSchema).max(STUDIO_DRAFT_MAX_CHAPTERS),
  font: StudioWritingFontSchema.optional(),
  ink: StudioInkColorSchema.optional(),
  meta: z.record(z.unknown()).optional(),
  version: z.number().int().nonnegative().optional(),
});
export type SaveStudioDraftRequest = z.infer<typeof SaveStudioDraftRequestSchema>;

export const StudioDraftSchema = z.object({
  id: z.string().min(1).max(128),
  ownerId: z.string().min(1),
  title: z.string().max(300),
  chapters: z.array(StudioDraftChapterSchema).max(STUDIO_DRAFT_MAX_CHAPTERS),
  font: StudioWritingFontSchema.optional(),
  ink: StudioInkColorSchema.optional(),
  meta: z.record(z.unknown()).optional(),
  version: z.number().int().positive(),
  createdAt: z.string(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable(),
});
export type StudioDraft = z.infer<typeof StudioDraftSchema>;
