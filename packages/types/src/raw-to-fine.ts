import { z } from 'zod';
import { GstTaxBreakdownSchema } from './commerce';

export const RawToFineLevelSchema = z.enum(['beginner', 'mid', 'ready']);
export type RawToFineLevel = z.infer<typeof RawToFineLevelSchema>;

export const RawToFineStatusSchema = z.enum([
  'uploaded',
  'assessed',
  'quoted',
  'awaiting_payment',
  'paid',
  'in_progress',
  'delivered',
  'handed_off_to_publishing',
  'cancelled'
]);
export type RawToFineStatus = z.infer<typeof RawToFineStatusSchema>;

export const RawToFineCurrencySchema = z.enum(['INR', 'USD']);
export type RawToFineCurrency = z.infer<typeof RawToFineCurrencySchema>;

export const RawToFineDeliverableFormatSchema = z.enum(['pdf', 'docx', 'html']);
export type RawToFineDeliverableFormat = z.infer<typeof RawToFineDeliverableFormatSchema>;

export const VirusScanStatusSchema = z.enum(['pending', 'clean', 'infected']);
export type VirusScanStatus = z.infer<typeof VirusScanStatusSchema>;

export const RawToFinePriceTierSchema = z.object({
  level: RawToFineLevelSchema,
  label: z.string(),
  description: z.string(),
  baseFeeInr: z.number().nonnegative(),
  perPageInr: z.number().nonnegative(),
  baseFeeUsd: z.number().nonnegative(),
  perPageUsd: z.number().nonnegative(),
  estimatedTurnaroundDays: z.number().int().positive(),
  includedRevisions: z.number().int().nonnegative()
});
export type RawToFinePriceTier = z.infer<typeof RawToFinePriceTierSchema>;

export const CreateRawToFineOrderInputSchema = z.object({
  title: z.string().trim().min(3).max(240),
  fileName: z.string().trim().min(3).max(200),
  mimeType: z.enum([
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]),
  sizeBytes: z.number().int().positive().max(50 * 1024 * 1024),
  pageCount: z.number().int().min(1).max(2000),
  virusScanStatus: VirusScanStatusSchema.default('clean'),
  bookingId: z.string().trim().max(120).optional(),
  currency: RawToFineCurrencySchema.default('INR'),
  buyerCountry: z.string().trim().min(2).max(2).default('IN'),
  buyerStateCode: z.string().trim().max(2).optional(),
  buyerGstin: z.string().trim().max(15).optional(),
  customerNotes: z.string().trim().max(2000).optional()
});
export type CreateRawToFineOrderInput = z.infer<typeof CreateRawToFineOrderInputSchema>;

export const ConfirmRawToFineLevelInputSchema = z.object({
  confirmedLevel: RawToFineLevelSchema,
  confirmedPages: z.number().int().min(1).max(2000).optional(),
  consultantNotes: z.string().trim().max(2000).optional(),
  expectedDeliveryDate: z.string().datetime().optional()
});
export type ConfirmRawToFineLevelInput = z.infer<typeof ConfirmRawToFineLevelInputSchema>;

export const UpdateRawToFineTrackingInputSchema = z.object({
  status: z.enum(['paid', 'in_progress', 'delivered', 'cancelled']).optional(),
  expectedDeliveryDate: z.string().datetime().optional(),
  note: z.string().trim().min(1).max(2000).optional(),
  incrementRevision: z.boolean().optional()
});
export type UpdateRawToFineTrackingInput = z.infer<typeof UpdateRawToFineTrackingInputSchema>;

export const AttachRawToFineDeliverableInputSchema = z.object({
  format: RawToFineDeliverableFormatSchema,
  fileName: z.string().trim().min(3).max(200),
  sizeBytes: z.number().int().positive().max(100 * 1024 * 1024),
  checksumSha256: z
    .string()
    .regex(/^[a-f0-9]{64}$/i)
    .optional()
});
export type AttachRawToFineDeliverableInput = z.infer<typeof AttachRawToFineDeliverableInputSchema>;

export const HandoffToPublishingInputSchema = z.object({
  targetBookId: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(1000).optional()
});
export type HandoffToPublishingInput = z.infer<typeof HandoffToPublishingInputSchema>;

export const RawToFineQuoteSchema = z.object({
  level: RawToFineLevelSchema,
  pages: z.number().int().positive(),
  currency: RawToFineCurrencySchema,
  baseFee: z.number().nonnegative(),
  perPageFee: z.number().nonnegative(),
  pagesSubtotal: z.number().nonnegative(),
  subtotal: z.number().nonnegative(),
  gst: GstTaxBreakdownSchema,
  totalAmount: z.number().nonnegative(),
  quotedAt: z.string().datetime(),
  validUntil: z.string().datetime()
});
export type RawToFineQuote = z.infer<typeof RawToFineQuoteSchema>;

export const RawToFineDeliverableSchema = z.object({
  id: z.string(),
  format: RawToFineDeliverableFormatSchema,
  fileName: z.string(),
  storageKey: z.string(),
  sizeBytes: z.number().int().positive(),
  checksumSha256: z.string().optional(),
  uploadedBy: z.string(),
  uploadedAt: z.string().datetime()
});
export type RawToFineDeliverable = z.infer<typeof RawToFineDeliverableSchema>;

export const RawToFineWorkNoteSchema = z.object({
  id: z.string(),
  authorId: z.string(),
  note: z.string(),
  statusAtTime: RawToFineStatusSchema,
  createdAt: z.string().datetime()
});
export type RawToFineWorkNote = z.infer<typeof RawToFineWorkNoteSchema>;

export const RawToFineOrderSchema = z.object({
  id: z.string(),
  customerId: z.string(),
  customerEmail: z.string().email(),
  customerName: z.string(),
  title: z.string(),
  status: RawToFineStatusSchema,
  sourceFile: z.object({
    fileName: z.string(),
    mimeType: z.string(),
    sizeBytes: z.number().int().positive(),
    pageCount: z.number().int().positive(),
    virusScanStatus: VirusScanStatusSchema,
    privateStorageKey: z.string()
  }),
  bookingId: z.string().optional(),
  currency: RawToFineCurrencySchema,
  buyerCountry: z.string(),
  buyerStateCode: z.string().optional(),
  buyerGstin: z.string().optional(),
  customerNotes: z.string().optional(),
  aiPreAssessment: z
    .object({
      suggestedLevel: RawToFineLevelSchema,
      rationale: z.string(),
      assessedAt: z.string().datetime()
    })
    .optional(),
  confirmedLevel: RawToFineLevelSchema.optional(),
  confirmedPages: z.number().int().positive().optional(),
  confirmedByConsultantId: z.string().optional(),
  confirmedAt: z.string().datetime().optional(),
  quote: RawToFineQuoteSchema.optional(),
  paymentOrderId: z.string().optional(),
  paymentCheckoutUrl: z.string().optional(),
  paidAt: z.string().datetime().optional(),
  expectedDeliveryDate: z.string().datetime(),
  revisionCount: z.number().int().nonnegative(),
  workNotes: z.array(RawToFineWorkNoteSchema),
  deliverables: z.array(RawToFineDeliverableSchema),
  publishingHandoff: z
    .object({
      handoffId: z.string(),
      targetBookId: z.string().optional(),
      notes: z.string().optional(),
      handedOffAt: z.string().datetime()
    })
    .optional(),
  dpdpPrivateOnly: z.literal(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});
export type RawToFineOrder = z.infer<typeof RawToFineOrderSchema>;
