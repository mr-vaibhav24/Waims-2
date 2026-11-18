import { z } from 'zod';

export const PodTrimSizeSchema = z.enum([
  'royal_octavo', // 156 x 234 mm (Academic standard)
  'crown_quarto', // 189 x 246 mm
  'demi_octavo',  // 140 x 216 mm
  'a5',           // 148 x 210 mm
]);
export type PodTrimSize = z.infer<typeof PodTrimSizeSchema>;

export const PodPaperTypeSchema = z.enum([
  'cream_70gsm', // 0.055 mm per leaf / 2 pages
  'white_80gsm', // 0.049 mm per leaf / 2 pages
  'bond_100gsm', // 0.062 mm per leaf / 2 pages
]);
export type PodPaperType = z.infer<typeof PodPaperTypeSchema>;

export const PodSpineCalculationSchema = z.object({
  pageCount: z.number().int().min(24),
  paperType: PodPaperTypeSchema,
  trimSize: PodTrimSizeSchema,
  leafThicknessMm: z.number(),
  spineWidthMm: z.number(),
  trimWidthMm: z.number(),
  trimHeightMm: z.number(),
  bleedMm: z.number(),
  fullCoverWidthMm: z.number(),
  fullCoverHeightMm: z.number(),
});
export type PodSpineCalculation = z.infer<typeof PodSpineCalculationSchema>;

export const PodValidationReportSchema = z.object({
  isValid: z.boolean(),
  errors: z.array(z.string()),
  warnings: z.array(z.string()),
  spineCalc: PodSpineCalculationSchema,
  interiorDpiOk: z.boolean(),
  cmykColorOk: z.boolean(),
  pageCountEven: z.boolean(),
});
export type PodValidationReport = z.infer<typeof PodValidationReportSchema>;

// Ebook & ONIX 3.0 Schemas
export const OnixContributorSchema = z.object({
  sequence: z.enum(['first', 'additional']).default('first'),
  role: z.enum(['author', 'editor', 'translator']).default('author'),
  name: z.string().min(1),
  biography: z.string().optional(),
});
export type OnixContributor = z.infer<typeof OnixContributorSchema>;

export const OnixProductSchema = z.object({
  recordReference: z.string(),
  isbn13: z.string().regex(/^(978|979)\d{10}$/),
  title: z.string().min(1),
  subtitle: z.string().optional(),
  contributors: z.array(OnixContributorSchema).min(1),
  publicationDate: z.string(), // YYYYMMDD
  publisher: z.string().default('WAIMS Academic Press'),
  subjectCodeBisac: z.string().default('LCO000000'), // Literary Collections
  subjectCodeThema: z.string().default('JB'), // Academic / Society & social sciences
  description: z.string().min(20),
  priceInr: z.number().positive(),
  priceUsd: z.number().positive(),
  language: z.enum(['en', 'hi', 'sa']).default('en'),
  productForm: z.enum(['EA', 'BC']).default('EA'), // EA = Digital, BC = Paperback
});
export type OnixProduct = z.infer<typeof OnixProductSchema>;

// Audio Distribution Schemas
export const AudioChannelSchema = z.enum([
  'google_play_audio',
  'spotify',
  'kobo',
  'audible',
]);
export type AudioChannel = z.infer<typeof AudioChannelSchema>;

export const NarrationTypeSchema = z.enum([
  'ai_generated',
  'human_recorded',
  'hybrid',
]);
export type NarrationType = z.infer<typeof NarrationTypeSchema>;

export const AudioDistributionEligibilitySchema = z.object({
  channel: AudioChannelSchema,
  eligible: z.boolean(),
  reason: z.string(),
  aiDisclosureRequired: z.boolean(),
  spokenDisclosureVerified: z.boolean(),
});
export type AudioDistributionEligibility = z.infer<typeof AudioDistributionEligibilitySchema>;

// Overall Title Distribution State
export const DistributionChannelKeySchema = z.enum([
  'pod_india',
  'google_play_books',
  'amazon_partner',
  'google_play_audio',
  'spotify',
  'kobo',
  'audible',
]);
export type DistributionChannelKey = z.infer<typeof DistributionChannelKeySchema>;

export const ChannelDistributionStatusSchema = z.enum([
  'draft',
  'validating',
  'ready',
  'queued',
  'submitted',
  'live',
  'rejected',
  'ineligible',
]);
export type ChannelDistributionStatus = z.infer<typeof ChannelDistributionStatusSchema>;

export const ChannelStateSchema = z.object({
  channel: DistributionChannelKeySchema,
  status: ChannelDistributionStatusSchema,
  lastUpdated: z.string(),
  externalTrackingId: z.string().optional(),
  message: z.string().optional(),
});
export type ChannelState = z.infer<typeof ChannelStateSchema>;

export const TitleDistributionSummarySchema = z.object({
  bookId: z.string(),
  title: z.string(),
  channels: z.record(DistributionChannelKeySchema, ChannelStateSchema),
});
export interface TitleDistributionSummary {
  bookId: string;
  title: string;
  channels: Record<DistributionChannelKey, ChannelState>;
}
