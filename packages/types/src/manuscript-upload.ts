import { z } from 'zod';

export const ORIGINAL_WORK_DECLARATION_VERSION = '2026-11-21-v1';
export const ORIGINAL_WORK_DECLARATION_TEXT =
  'I confirm that this manuscript is my original, unpublished work, has not been published elsewhere by another publisher or self-published, and I hold full rights to submit it for WAIMS editorial review.';

export const ManuscriptMimeTypeSchema = z.enum([
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/pdf',
  'text/plain',
]);
export type ManuscriptMimeType = z.infer<typeof ManuscriptMimeTypeSchema>;

export const UploadManuscriptRequestSchema = z.object({
  filename: z.string().trim().min(1).max(240),
  contentBase64: z.string().min(4),
  bookId: z.string().trim().min(1).optional(),
  title: z.string().trim().min(2).max(240).optional(),
  language: z.enum(['en', 'hi', 'mixed']).default('en'),
  extractedTextOverride: z.string().max(2_000_000).optional(),
  requireOcrIfScanned: z.boolean().default(false),
});
export type UploadManuscriptRequest = z.input<typeof UploadManuscriptRequestSchema>;

export const RequestManuscriptReviewSchema = z.object({
  declarationAccepted: z.literal(true),
  title: z.string().trim().min(2).max(240).optional(),
});
export type RequestManuscriptReviewInput = z.infer<typeof RequestManuscriptReviewSchema>;

export interface DetectedIsbnMatch {
  raw: string;
  normalized: string;
  format: 'ISBN-10' | 'ISBN-13';
  validChecksum: boolean;
  contextSnippet: string;
}

export interface ImportedChapterDraft {
  id: string;
  title: string;
  html: string;
  plainText: string;
  wordCount: number;
  order: number;
}

export interface OriginalWorkDeclarationRecord {
  declaredBy: string;
  declaredByName: string;
  declarationVersion: string;
  declarationText: string;
  acceptedAt: string;
  ipAddress: string | null;
}

export interface ManuscriptUploadRecord {
  id: string;
  ownerId: string;
  bookId: string | null;
  title: string;
  originalFilename: string;
  mimeType: ManuscriptMimeType;
  sizeBytes: number;
  language: 'en' | 'hi' | 'mixed';
  status: 'converted' | 'needs_ocr' | 'submitted_for_review';
  ocrApplied: boolean;
  chapters: ImportedChapterDraft[];
  detectedIsbns: DetectedIsbnMatch[];
  hasAlreadyPublishedFlag: boolean;
  declaration: OriginalWorkDeclarationRecord | null;
  similarityCheck: {
    status: 'not_run' | 'completed';
    overallScorePct: number | null;
    wordCount: number;
    checkedAt: string | null;
  };
  createdAt: string;
  updatedAt: string;
}
