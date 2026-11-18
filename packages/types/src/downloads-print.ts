import { z } from 'zod';

/** Owner decision 2026-11-20: No offline flip-book downloads — digital PDF & EPUB only. */
export const DigitalDownloadFormatSchema = z.enum(['pdf_single', 'pdf_spread', 'epub']);
export type DigitalDownloadFormat = z.infer<typeof DigitalDownloadFormatSchema>;

export const PrintPdfStandardSchema = z.enum(['PDF/X-4', 'PDF/X-1a']);
export type PrintPdfStandard = z.infer<typeof PrintPdfStandardSchema>;

export const CmykIccProfileSchema = z.enum(['FOGRA39', 'GRACoL', 'ISOcoated_v2', 'custom']);
export type CmykIccProfile = z.infer<typeof CmykIccProfileSchema>;

export const PrintWorkFormatSchema = z.enum([
  'book_interior',
  'book_cover_wrap',
  'article_a4',
  'article_letter',
]);
export type PrintWorkFormat = z.infer<typeof PrintWorkFormatSchema>;

export const UpdateDownloadPolicySchema = z.object({
  allowDownload: z.boolean(),
});
export type UpdateDownloadPolicyInput = z.infer<typeof UpdateDownloadPolicySchema>;

export const PreflightImageCheckInputSchema = z.object({
  name: z.string().trim().min(1).max(160),
  widthPx: z.number().int().positive(),
  heightPx: z.number().int().positive(),
  targetWidthMm: z.number().positive(),
  targetHeightMm: z.number().positive(),
  colorSpace: z.enum(['CMYK', 'RGB', 'Gray']).default('CMYK'),
});

export const PrintPreflightRequestSchema = z.object({
  workFormat: PrintWorkFormatSchema.default('book_interior'),
  standard: PrintPdfStandardSchema.default('PDF/X-4'),
  iccProfile: CmykIccProfileSchema.default('FOGRA39'),
  trimWidthMm: z.number().min(80).max(350).default(152.4),
  trimHeightMm: z.number().min(100).max(450).default(228.6),
  bleedMm: z.number().min(0).max(10).default(3),
  pageCount: z.number().int().min(1).max(2000).default(200),
  expectedSpineWidthMm: z.number().min(0).max(120).optional(),
  actualSpineWidthMm: z.number().min(0).max(120).optional(),
  fontsEmbedded: z.boolean().default(true),
  hasRgbElements: z.boolean().default(false),
  maxInkCoveragePct: z.number().min(0).max(400).default(280),
  images: z.array(PreflightImageCheckInputSchema).max(200).default([]),
});
export type PrintPreflightRequest = z.input<typeof PrintPreflightRequestSchema>;

export const GeneratePrintPdfRequestSchema = PrintPreflightRequestSchema.extend({
  title: z.string().trim().min(1).max(240).optional(),
  isbn: z.string().trim().max(24).nullable().optional(),
  versionLabel: z.string().trim().max(40).default('v1.0'),
  includeCropMarks: z.boolean().default(true),
  includeRegistrationMarks: z.boolean().default(true),
  includeColorBars: z.boolean().default(true),
  includeSlugLine: z.boolean().default(true),
  overridePreflight: z.boolean().default(false),
  overrideReason: z.string().trim().max(500).optional(),
  requireGhostscriptCmyk: z.boolean().default(false),
});
export type GeneratePrintPdfRequest = z.input<typeof GeneratePrintPdfRequestSchema>;

export interface PreflightCheckItem {
  id: string;
  label: string;
  passed: boolean;
  severity: 'error' | 'warning';
  detail: string;
  fixHint?: string;
}

export interface PrintPreflightReport {
  passed: boolean;
  standard: PrintPdfStandard;
  iccProfile: CmykIccProfile;
  errorsCount: number;
  warningsCount: number;
  checks: PreflightCheckItem[];
  checkedAt: string;
}

export interface ReaderDownloadOption {
  format: DigitalDownloadFormat;
  label: string;
  watermarked: boolean;
  downloadUrl: string;
  expiresAt: string;
}
