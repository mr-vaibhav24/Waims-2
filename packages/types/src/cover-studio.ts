import { z } from 'zod';

export const PaperStockSchema = z.enum([
  'cream_80gsm',
  'white_80gsm',
  'matte_100gsm',
  'coated_130gsm',
]);
export type PaperStock = z.infer<typeof PaperStockSchema>;

export const BindingTypeSchema = z.enum(['paperback', 'hardcover']);
export type BindingType = z.infer<typeof BindingTypeSchema>;

export const CoverFocalPointSchema = z.object({
  x: z.number().min(0).max(1).default(0.5),
  y: z.number().min(0).max(1).default(0.5),
});
export type CoverFocalPoint = z.infer<typeof CoverFocalPointSchema>;

export const CoverLayerSchema = z.object({
  id: z.string().min(1),
  kind: z.enum([
    'background_image',
    'title',
    'subtitle',
    'author',
    'publisher_logo',
    'qrate_badge',
    'acceptance_seal',
    'back_blurb',
    'author_photo',
    'author_bio',
    'price',
    'isbn_barcode',
  ]),
  surface: z.enum(['front', 'spine', 'back', 'full_wrap']).default('front'),
  xMm: z.number().default(0),
  yMm: z.number().default(0),
  widthMm: z.number().positive().optional(),
  heightMm: z.number().positive().optional(),
  text: z.string().max(4000).optional(),
  assetId: z.string().optional(),
  zoom: z.number().min(0.25).max(5).default(1),
  rotationDeg: z.number().min(-180).max(180).default(0),
  brightness: z.number().min(0.2).max(2.5).default(1),
  contrast: z.number().min(0.2).max(2.5).default(1),
  fontToken: z.string().max(60).optional(),
  colorToken: z.string().max(60).optional(),
});
export type CoverLayer = z.infer<typeof CoverLayerSchema>;

export const CreateCoverDesignSchema = z.object({
  name: z.string().trim().min(1).max(120),
  templateId: z.string().trim().max(80).default('classic-serif'),
  trimWidthMm: z.number().min(100).max(300).default(152.4), // 6x9 in default
  trimHeightMm: z.number().min(140).max(400).default(228.6),
  pageCount: z.number().int().min(16).max(2000).default(200),
  paperStock: PaperStockSchema.default('cream_80gsm'),
  bindingType: BindingTypeSchema.default('paperback'),
  bleedMm: z.number().min(0).max(10).default(3),
  focalPoint: CoverFocalPointSchema.default({ x: 0.5, y: 0.5 }),
  layers: z.array(CoverLayerSchema).max(60).default([]),
  activate: z.boolean().default(false),
});
export type CreateCoverDesignInput = z.input<typeof CreateCoverDesignSchema>;

export const UpdateCoverDesignSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  templateId: z.string().trim().max(80).optional(),
  trimWidthMm: z.number().min(100).max(300).optional(),
  trimHeightMm: z.number().min(140).max(400).optional(),
  pageCount: z.number().int().min(16).max(2000).optional(),
  paperStock: PaperStockSchema.optional(),
  bindingType: BindingTypeSchema.optional(),
  bleedMm: z.number().min(0).max(10).optional(),
  focalPoint: CoverFocalPointSchema.optional(),
  layers: z.array(CoverLayerSchema).max(60).optional(),
});
export type UpdateCoverDesignInput = z.infer<typeof UpdateCoverDesignSchema>;

export const UploadCoverAssetSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  contentBase64: z.string().min(8),
  widthPx: z.number().int().positive().max(20_000).optional(),
  heightPx: z.number().int().positive().max(20_000).optional(),
  originalWidthPx: z.number().int().positive().max(50_000).optional(),
  originalHeightPx: z.number().int().positive().max(50_000).optional(),
  targetWidthMm: z.number().positive().max(600).default(158.4),
  targetHeightMm: z.number().positive().max(600).default(234.6),
});
export type UploadCoverAssetInput = z.input<typeof UploadCoverAssetSchema>;

export interface CoverGeometry {
  trimWidthMm: number;
  trimHeightMm: number;
  bleedMm: number;
  spineWidthMm: number;
  fullWrapWidthMm: number;
  fullWrapHeightMm: number;
  safeMarginMm: number;
  spineSafeMarginMm: number;
}

export interface CoverAssetRecord {
  id: string;
  bookId: string;
  ownerId: string;
  filename: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  sizeBytes: number;
  widthPx: number;
  heightPx: number;
  originalWidthPx?: number;
  originalHeightPx?: number;
  effectiveDpi: number;
  meetsPrintDpi: boolean;
  metadataStripped: boolean;
  isPublic: boolean;
  sha256: string;
  createdAt: string;
  signedUrl?: string;
}

export interface CoverDpiReport {
  minRequiredDpi: number;
  passed: boolean;
  warnings: string[];
  images: Array<{
    assetId: string;
    filename: string;
    widthPx: number;
    heightPx: number;
    effectiveDpi: number;
    passed: boolean;
  }>;
}

export interface CoverDesignRecord {
  id: string;
  bookId: string;
  ownerId: string;
  name: string;
  isActive: boolean;
  templateId: string;
  pageCount: number;
  paperStock: PaperStock;
  bindingType: BindingType;
  geometry: CoverGeometry;
  focalPoint: CoverFocalPoint;
  layers: CoverLayer[];
  dpiReport: CoverDpiReport;
  createdAt: string;
  updatedAt: string;
}

export interface CoverRenderOutput {
  designId: string;
  bookId: string;
  ebookCover: { widthPx: 1600; heightPx: 2560; format: 'svg'; content: string };
  catalogueThumbnail: { widthPx: 400; heightPx: 640; format: 'svg'; content: string };
  printWrap: {
    widthMm: number;
    heightMm: number;
    spineWidthMm: number;
    bleedMm: number;
    dpiPassed: boolean;
    format: 'pdf';
    pdfBase64: string;
  };
  renderedAt: string;
}
