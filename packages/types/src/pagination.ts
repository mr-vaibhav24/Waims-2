import { z } from 'zod';

export const TrimSizeSchema = z.object({
  id: z.string(),
  name: z.string(),
  widthMm: z.number().positive(),
  heightMm: z.number().positive(),
  widthInches: z.number().positive(),
  heightInches: z.number().positive(),
});

export type TrimSize = z.infer<typeof TrimSizeSchema>;

export const STANDARD_TRIM_SIZES: Record<string, TrimSize> = {
  royal: {
    id: 'royal',
    name: 'Royal Octavo (6.14 × 9.21 in)',
    widthMm: 156,
    heightMm: 234,
    widthInches: 6.14,
    heightInches: 9.21,
  },
  crownQuarto: {
    id: 'crown-quarto',
    name: 'Crown Quarto (7.44 × 9.68 in)',
    widthMm: 189,
    heightMm: 246,
    widthInches: 7.44,
    heightInches: 9.68,
  },
  demyOctavo: {
    id: 'demy-octavo',
    name: 'Demy Octavo (5.5 × 8.5 in)',
    widthMm: 140,
    heightMm: 216,
    widthInches: 5.5,
    heightInches: 8.5,
  },
  a5: {
    id: 'a5',
    name: 'ISO A5 (5.83 × 8.27 in)',
    widthMm: 148,
    heightMm: 210,
    widthInches: 5.83,
    heightInches: 8.27,
  },
  a4: {
    id: 'a4',
    name: 'ISO A4 (8.27 × 11.69 in)',
    widthMm: 210,
    heightMm: 297,
    widthInches: 8.27,
    heightInches: 11.69,
  },
};

export const MarginSettingsSchema = z.object({
  topMm: z.number().default(20),
  bottomMm: z.number().default(22),
  insideMm: z.number().default(24), // gutter
  outsideMm: z.number().default(18),
  bleedMm: z.number().default(3),
});

export type MarginSettings = z.infer<typeof MarginSettingsSchema>;

// QC (P2-T10): settings are written into generated CSS, so string fields are format-checked.
const FontStack = z.string().max(200).regex(/^[A-Za-z0-9 ,"'\-]+$/, 'Font names may only contain letters, digits, spaces, commas, quotes and hyphens');
const HexColor = z.string().regex(/^#[0-9a-fA-F]{3,8}$/, 'Use a hex colour such as #1a202c');
const HeaderText = z.string().max(120).regex(/^[^"\\<>{};\n\r]*$/, 'Header text cannot contain quotes, backslashes, angle brackets, braces or semicolons');

export const TypographySettingsSchema = z.object({
  bodyFont: FontStack.default('Merriweather, "Noto Serif Devanagari", Georgia, serif'),
  headingFont: FontStack.default('Cinzel, "Noto Serif Devanagari", Garamond, serif'),
  bodyFontSizePt: z.number().default(10.5),
  bodyLineHeight: z.number().default(1.45),
  headingLineHeight: z.number().default(1.2),
  paragraphIndentMm: z.number().default(5),
  paragraphSpacingMm: z.number().default(0),
  hyphenation: z.boolean().default(true),
});

export type TypographySettings = z.infer<typeof TypographySettingsSchema>;

export const HeaderFooterSettingsSchema = z.object({
  runningHeaderMode: z.enum(['title-chapter', 'chapter-only', 'book-author', 'none']).default('title-chapter'),
  runningHeaderVerso: HeaderText.default('Book Title'),
  runningHeaderRecto: HeaderText.default('Chapter Title'),
  folioPosition: z.enum(['bottom-center', 'bottom-outside', 'top-outside', 'top-center']).default('bottom-outside'),
  folioFormat: z.enum(['arabic', 'roman', 'none']).default('arabic'),
  hideFolioOnChapterStart: z.boolean().default(true),
});

export type HeaderFooterSettings = z.infer<typeof HeaderFooterSettingsSchema>;

export const PaletteSettingsSchema = z.object({
  primary: HexColor.default('#1a202c'),
  secondary: HexColor.default('#4a5568'),
  background: HexColor.default('#ffffff'),
  text: HexColor.default('#111827'),
  accent: HexColor.default('#0d9488'),
});

export type PaletteSettings = z.infer<typeof PaletteSettingsSchema>;

export const BookTemplateSettingsSchema = z.object({
  trimSize: TrimSizeSchema.default(STANDARD_TRIM_SIZES.royal),
  margins: MarginSettingsSchema.default({}),
  typography: TypographySettingsSchema.default({}),
  headersFooters: HeaderFooterSettingsSchema.default({}),
  palette: PaletteSettingsSchema.default({}),
  version: z.number().default(1),
});

export type BookTemplateSettings = z.infer<typeof BookTemplateSettingsSchema>;

export const BookTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.enum(['academic', 'trade', 'textbook', 'poetry']),
  description: z.string(),
  defaultSettings: BookTemplateSettingsSchema,
  liquidSource: z.string(),
  cssSource: z.string(),
});

export type BookTemplate = z.infer<typeof BookTemplateSchema>;

export const FootnoteItemSchema = z.object({
  index: z.number(),
  text: z.string(),
});

export type FootnoteItem = z.infer<typeof FootnoteItemSchema>;

export const PageItemSchema = z.object({
  pageNumber: z.number(),
  displayPage: z.string(),
  isVerso: z.boolean(),
  isRecto: z.boolean(),
  isChapterStart: z.boolean(),
  chapterId: z.string().nullable(),
  chapterTitle: z.string().nullable(),
  sectionAnchors: z.array(z.string()),
  runningHeader: z.string(),
  runningFooter: z.string(),
  wordCount: z.number(),
  charCount: z.number(),
  hasFootnotes: z.boolean(),
  footnotes: z.array(FootnoteItemSchema),
  htmlContent: z.string(),
});

export type PageItem = z.infer<typeof PageItemSchema>;

export const ChapterPageRangeSchema = z.object({
  startPage: z.number(),
  endPage: z.number(),
  title: z.string(),
  anchor: z.string(),
});

export type ChapterPageRange = z.infer<typeof ChapterPageRangeSchema>;

export const PaginationManifestSchema = z.object({
  bookId: z.string(),
  templateId: z.string(),
  settingsHash: z.string(),
  contentHash: z.string(),
  generatedAt: z.string(),
  totalPages: z.number(),
  totalWords: z.number(),
  pages: z.array(PageItemSchema),
  chapterMap: z.record(ChapterPageRangeSchema),
  anchorMap: z.record(z.number()),
});

export type PaginationManifest = z.infer<typeof PaginationManifestSchema>;

export const ChapterInputSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  title: z.string().max(300),
  html: z.string().max(500_000),
  author: z.string().max(200).optional(),
  footnotes: z.array(FootnoteItemSchema).max(1000).optional(),
});

export type ChapterInput = z.infer<typeof ChapterInputSchema>;

export const RenderRequestSchema = z.object({
  bookId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  bookTitle: z.string().max(300),
  bookAuthor: z.string().max(200).optional(),
  templateId: z.string().max(64).default('academic-monograph'),
  chapters: z.array(ChapterInputSchema).min(1).max(200),
  customSettings: BookTemplateSettingsSchema.partial().optional(),
  language: z.enum(['en', 'hi', 'bilingual']).optional().default('en'),
});

export type RenderRequest = z.input<typeof RenderRequestSchema>;

export const RenderResponseSchema = z.object({
  success: z.boolean(),
  manifest: PaginationManifestSchema,
  cached: z.boolean(),
  renderTimeMs: z.number(),
  warnings: z.array(z.string()),
});

export type RenderResponse = z.infer<typeof RenderResponseSchema>;
