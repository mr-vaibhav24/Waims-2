import { z } from 'zod';

export const ImportFormatSchema = z.enum(['docx', 'pdf', 'paste', 'markdown', 'txt']);
export type ImportFormat = z.infer<typeof ImportFormatSchema>;

export const DocumentElementTypeSchema = z.enum([
  'heading',
  'paragraph',
  'list_item',
  'table',
  'image',
  'callout',
  'equation',
  'footnote',
]);
export type DocumentElementType = z.infer<typeof DocumentElementTypeSchema>;

export const DocumentElementSchema = z.object({
  id: z.string(),
  type: DocumentElementTypeSchema,
  level: z.number().int().min(1).max(6).optional(),
  text: z.string(),
  html: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});
export type DocumentElement = z.infer<typeof DocumentElementSchema>;

export const ImportWarningSeveritySchema = z.enum(['info', 'warning', 'dropped']);
export type ImportWarningSeverity = z.infer<typeof ImportWarningSeveritySchema>;

export const ImportWarningSchema = z.object({
  code: z.string(),
  message: z.string(),
  location: z.string().optional(),
  severity: ImportWarningSeveritySchema,
});
export type ImportWarning = z.infer<typeof ImportWarningSchema>;

export const ImportReportSchema = z.object({
  id: z.string(),
  originalFileName: z.string(),
  format: ImportFormatSchema,
  fileSizeBytes: z.number().int().nonnegative(),
  pageCountEstimated: z.number().int().positive(),
  wordCount: z.number().int().nonnegative(),
  fidelityScorePct: z.number().min(0).max(100),
  elementsCount: z.record(z.number()),
  elements: z.array(DocumentElementSchema),
  warnings: z.array(ImportWarningSchema),
  scannedClean: z.boolean().default(true),
  createdAt: z.string(),
});
export type ImportReport = z.infer<typeof ImportReportSchema>;

export const ImportDocumentRequestSchema = z.object({
  bookId: z.string(),
  format: ImportFormatSchema,
  fileName: z.string(),
  fileSizeBytes: z.number().max(52428800, 'File exceeds maximum 50MB limit'), // 50MB limit
  content: z.string().min(1, 'Import content cannot be empty'),
  isBase64: z.boolean().default(false),
});
export type ImportDocumentRequest = z.infer<typeof ImportDocumentRequestSchema>;
