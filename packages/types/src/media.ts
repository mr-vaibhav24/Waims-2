import { z } from 'zod';

export const MediaBucketSchema = z.enum(['public', 'private']);
export type MediaBucket = z.infer<typeof MediaBucketSchema>;

export const MediaCategorySchema = z.enum([
  'cover',
  'author_photo',
  'manuscript',
  'review_attachment',
  'press_asset'
]);
export type MediaCategory = z.infer<typeof MediaCategorySchema>;

export const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'application/pdf',
  'application/epub+zip',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
] as const;

export const PresignedUploadRequestSchema = z.object({
  fileName: z.string().min(1).max(255),
  fileSizeBytes: z.number().int().positive().max(50 * 1024 * 1024, 'File size exceeds maximum limit of 50MB'),
  mimeType: z.enum(ALLOWED_MIME_TYPES, {
    errorMap: () => ({ message: 'Unsupported file type. Only JPEG, PNG, WebP, AVIF, PDF, EPUB, and DOCX are allowed.' })
  }),
  category: MediaCategorySchema,
  bookId: z.string().uuid().optional()
});
export type PresignedUploadRequest = z.infer<typeof PresignedUploadRequestSchema>;

export const PresignedUploadResponseSchema = z.object({
  uploadUrl: z.string(),
  fileKey: z.string(),
  bucket: MediaBucketSchema,
  expiresAt: z.string().datetime()
});
export type PresignedUploadResponse = z.infer<typeof PresignedUploadResponseSchema>;

export const MediaScanResultSchema = z.object({
  isClean: boolean(),
  virusDetected: z.string().optional(),
  mimeVerified: z.boolean(),
  detectedMime: z.string()
});
export type MediaScanResult = z.infer<typeof MediaScanResultSchema>;

function boolean() {
  return z.boolean();
}
