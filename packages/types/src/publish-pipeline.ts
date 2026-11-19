import { z } from 'zod';

export const PublishBookSchema = z.object({
  submissionId: z.string().trim().min(1, 'submissionId is required'),
  publicationId: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1, 'Title is required').max(300),
  subtitle: z.string().trim().max(300).nullable().optional(),
  hindiTitle: z.string().trim().max(300).nullable().optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  hindiDescription: z.string().trim().max(5000).nullable().optional(),
  slug: z.string().trim().regex(/^[a-z0-9][a-z0-9-]{0,159}$/i, 'Invalid slug format').optional(),
  stream: z.string().trim().max(100).nullable().optional(),
  theme: z.string().trim().max(100).nullable().optional(),
  language: z.enum(['en', 'hi', 'bilingual']).default('en'),
  bookType: z.enum(['common', 'individual', 'institutional']).default('common'),
  isbn: z.string().trim().max(32).nullable().optional(),
  doi: z.string().trim().max(128).nullable().optional(),
  coverUrl: z.string().trim().url().nullable().optional(),
  authorId: z.string().trim().min(1, 'authorId is required'),
  authorName: z.string().trim().min(1, 'authorName is required'),
  authorEmail: z.string().trim().email().optional(),
  allowDownload: z.boolean().default(true),
  isPaid: z.boolean().default(false),
  priceInr: z.number().int().min(0).default(0),
  peerReviewed: z.boolean().default(false),
  forcePublish: z.boolean().default(false),
  chapters: z.array(
    z.object({
      id: z.string().trim().min(1),
      chapterNumber: z.number().int().min(1).optional(),
      title: z.string().trim().min(1),
      html: z.string().optional(),
      contentHtml: z.string().optional(),
      abstract: z.string().nullable().optional(),
      pageCount: z.number().int().min(0).default(1),
    })
  ).default([]),
});

export type PublishBookInput = z.input<typeof PublishBookSchema>;
export type PublishBookOutput = z.output<typeof PublishBookSchema>;

export interface PublishResult {
  success: boolean;
  publicationId: string;
  slug: string;
  status: 'published';
  title: string;
  certificateRegNo: string;
  certificateVerifyUrl: string;
  downloadsRegistered: boolean;
  allowDownload: boolean;
  isPaid: boolean;
  publishedAt: string;
}
