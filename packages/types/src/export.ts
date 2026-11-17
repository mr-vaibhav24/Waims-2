import { z } from 'zod';
import { BookTemplateSettingsSchema } from './pagination';

export const ExportFormatSchema = z.enum(['pdf', 'epub', 'html']);
export type ExportFormat = z.infer<typeof ExportFormatSchema>;

export const ExportStatusSchema = z.enum(['queued', 'processing', 'completed', 'failed']);
export type ExportStatus = z.infer<typeof ExportStatusSchema>;

export const WatermarkSettingsSchema = z.object({
  enabled: z.boolean().default(false),
  text: z.string().max(200).default('WAIMS Academic Edition'),
  layout: z.enum(['diagonal', 'footer', 'both']).default('diagonal'),
  opacity: z.number().min(0.01).max(1.0).default(0.15),
  fontSizePt: z.number().min(8).max(72).default(28),
  color: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).default('#666666'),
  memberId: z.string().optional(),
  memberEmail: z.string().email().optional(),
  orderId: z.string().optional(),
  timestamp: z.string().optional(),
});
export type WatermarkSettings = z.infer<typeof WatermarkSettingsSchema>;

export const PrintMarksSettingsSchema = z.object({
  cropMarks: z.boolean().default(true),
  bleedMarks: z.boolean().default(true),
  registrationMarks: z.boolean().default(false),
  bleedMm: z.number().min(0).max(25).default(3),
  markOffsetMm: z.number().min(0).max(20).default(3),
  markLengthMm: z.number().min(2).max(20).default(6),
});
export type PrintMarksSettings = z.infer<typeof PrintMarksSettingsSchema>;

export const ExportOptionsSchema = z.object({
  format: ExportFormatSchema,
  templateId: z.string().default('academic-monograph'),
  trimId: z.string().default('royal'),
  language: z.enum(['en', 'hi', 'bilingual']).default('en'),
  includeFrontMatter: z.boolean().default(true),
  includeBackMatter: z.boolean().default(true),
  customSettings: BookTemplateSettingsSchema.partial().optional(),
  watermark: WatermarkSettingsSchema.optional(),
  printMarks: PrintMarksSettingsSchema.optional(),
  isbn: z.string().max(32).optional(),
  publisher: z.string().max(200).default('WAIMS Academic Publishing'),
  publicationDate: z.string().optional(),
});
export type ExportOptions = z.infer<typeof ExportOptionsSchema>;

export const ExportJobSchema = z.object({
  id: z.string().uuid(),
  bookId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  bookTitle: z.string(),
  authorId: z.string(),
  authorName: z.string(),
  format: ExportFormatSchema,
  status: ExportStatusSchema,
  progress: z.number().min(0).max(100).default(0),
  options: ExportOptionsSchema,
  fileKey: z.string().optional(),
  fileName: z.string().optional(),
  fileSize: z.number().optional(),
  mimeType: z.string().optional(),
  checksumSha256: z.string().optional(),
  signedDownloadUrl: z.string().optional(),
  error: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  completedAt: z.string().optional(),
});
export type ExportJob = z.infer<typeof ExportJobSchema>;

export const CreateExportRequestSchema = z.object({
  bookId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  format: ExportFormatSchema,
  options: ExportOptionsSchema.partial().optional(),
});
export type CreateExportRequest = z.infer<typeof CreateExportRequestSchema>;

