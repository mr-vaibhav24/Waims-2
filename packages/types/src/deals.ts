import { z } from 'zod';
import { CurrencySchema, GstTaxBreakdownSchema } from './commerce';

export const DealStageSchema = z.enum([
  'request',
  'consultation',
  'quote',
  'won',
  'lost',
  'delivery',
  'closed'
]);
export type DealStage = z.infer<typeof DealStageSchema>;

export const DealServiceTypeSchema = z.enum([
  'website_development',
  'raw_to_fine',
  'publishing_consultation',
  'copyright_registration',
  'translation',
  'legal',
  'accreditation',
  'other'
]);
export type DealServiceType = z.infer<typeof DealServiceTypeSchema>;

export const DealQuoteStatusSchema = z.enum(['draft', 'sent', 'accepted', 'expired', 'superseded']);
export type DealQuoteStatus = z.infer<typeof DealQuoteStatusSchema>;

export const DealQuoteLineItemInputSchema = z.object({
  description: z.string().trim().min(2).max(300),
  sacCode: z.string().trim().regex(/^\d{6}$/, 'SAC code must be 6 digits').optional(),
  quantity: z.number().int().positive().max(1000).default(1),
  unitPrice: z.number().nonnegative().max(100_000_000),
  discountAmount: z.number().nonnegative().default(0)
});
export type DealQuoteLineItemInput = z.input<typeof DealQuoteLineItemInputSchema>;

export interface DealQuoteLineItem {
  description: string;
  sacCode: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  taxableAmount: number;
}

export interface DealQuote {
  id: string;
  quoteNumber: string;
  dealId: string;
  version: number;
  currency: z.infer<typeof CurrencySchema>;
  items: DealQuoteLineItem[];
  tax: z.infer<typeof GstTaxBreakdownSchema>;
  validUntil: string;
  notes?: string;
  status: DealQuoteStatus;
  createdBy: string;
  createdAt: string;
  acceptedAt: string | null;
}

export interface DealStageHistoryEntry {
  from: DealStage | null;
  to: DealStage;
  actorId: string;
  reason?: string;
  changedAt: string;
}

export interface DealRecord {
  id: string;
  dealNumber: string;
  title: string;
  serviceType: DealServiceType;
  stage: DealStage;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  organizationName?: string;
  buyerCountry: string;
  buyerStateCode?: string;
  buyerGstin?: string;
  assignedConsultantId: string | null;
  bookingId: string | null;
  requirements: string;
  estimatedBudgetInr: number | null;
  activeQuoteId: string | null;
  quotes: DealQuote[];
  paymentOrderId: string | null;
  checkoutUrl: string | null;
  expectedDeliveryDate: string | null;
  lostReason: string | null;
  stageHistory: DealStageHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export const CreateDealRequestSchema = z.object({
  title: z.string().trim().min(3).max(200),
  serviceType: DealServiceTypeSchema.default('website_development'),
  customerId: z.string().trim().min(1).optional(),
  customerName: z.string().trim().min(1).max(120).optional(),
  customerEmail: z.string().trim().email().optional(),
  customerPhone: z.string().trim().max(30).optional(),
  organizationName: z.string().trim().max(160).optional(),
  buyerCountry: z.string().trim().length(2).toUpperCase().default('IN'),
  buyerStateCode: z.string().trim().regex(/^\d{2}$/).optional(),
  buyerGstin: z.string().trim().max(15).optional(),
  assignedConsultantId: z.string().trim().min(1).nullable().optional(),
  bookingId: z.string().trim().min(1).max(120).optional(),
  requirements: z.string().trim().min(3).max(4000),
  estimatedBudgetInr: z.number().nonnegative().max(100_000_000).optional()
});
export type CreateDealRequest = z.input<typeof CreateDealRequestSchema>;

export const UpdateDealRequestSchema = z.object({
  stage: DealStageSchema.optional(),
  assignedConsultantId: z.string().trim().min(1).nullable().optional(),
  bookingId: z.string().trim().min(1).max(120).optional(),
  expectedDeliveryDate: z.string().datetime().nullable().optional(),
  lostReason: z.string().trim().max(500).optional(),
  reason: z.string().trim().max(500).optional()
});
export type UpdateDealRequest = z.input<typeof UpdateDealRequestSchema>;

export const CreateDealQuoteRequestSchema = z.object({
  currency: CurrencySchema.default('INR'),
  items: z.array(DealQuoteLineItemInputSchema).min(1).max(50),
  validUntil: z.string().datetime(),
  buyerCountry: z.string().trim().length(2).toUpperCase().optional(),
  buyerStateCode: z.string().trim().regex(/^\d{2}$/).optional(),
  buyerGstin: z.string().trim().max(15).optional(),
  notes: z.string().trim().max(2000).optional()
});
export type CreateDealQuoteRequest = z.input<typeof CreateDealQuoteRequestSchema>;

export const AcceptDealQuoteRequestSchema = z.object({
  quoteId: z.string().trim().min(1).optional(),
  redirectUrl: z.string().url().optional()
});
export type AcceptDealQuoteRequest = z.input<typeof AcceptDealQuoteRequestSchema>;

export interface DealBoardColumn {
  stage: DealStage;
  count: number;
  totalQuotedAmount: number;
  deals: DealRecord[];
}

export interface DealPipelineBoard {
  totalDeals: number;
  totalPipelineValue: number;
  wonValue: number;
  columns: DealBoardColumn[];
}
