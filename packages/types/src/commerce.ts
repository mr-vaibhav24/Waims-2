import { z } from 'zod';

/**
 * Currency code supported across WAIMS commerce.
 */
export const CurrencySchema = z.enum(['INR', 'USD', 'EUR', 'GBP']);
export type Currency = z.infer<typeof CurrencySchema>;

/**
 * Billing frequency: one-time project fee or recurring yearly/monthly.
 */
export const BillingIntervalSchema = z.enum(['one_time', 'monthly', 'yearly']);
export type BillingInterval = z.infer<typeof BillingIntervalSchema>;

/**
 * Pricing Plan Definition.
 */
export const PricingPlanSchema = z.object({
  id: z.string(),
  name: z.string(),
  badge: z.string().optional(),
  description: z.string(),
  interval: BillingIntervalSchema,
  priceInr: z.number().nonnegative(),
  priceUsd: z.number().nonnegative(),
  features: z.array(z.string()),
  quotas: z.object({
    bookProjects: z.number(), // -1 = unlimited
    aiChecks: z.number(),     // plagiarism / formatting / grammar checks
    storageMb: z.number(),
    teamMembers: z.number(),
  }),
  sacCode: z.string().default('998431'), // Online publishing & text content services
  isPopular: z.boolean().default(false),
  isActive: z.boolean().default(true),
});
export type PricingPlan = z.infer<typeof PricingPlanSchema>;

/**
 * Catalog Add-on Definition.
 */
export const AddonItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.enum(['audio', 'editorial', 'marketing', 'legal', 'print']),
  description: z.string(),
  priceInr: z.number().nonnegative(),
  priceUsd: z.number().nonnegative(),
  sacCode: z.string().default('998431'),
  isActive: z.boolean().default(true),
});
export type AddonItem = z.infer<typeof AddonItemSchema>;

/**
 * Indian State GST Codes (01 to 37).
 */
export const IndianStateCodeSchema = z.enum([
  '01', '02', '03', '04', '05', '06', '07', '08', '09', '10',
  '11', '12', '13', '14', '15', '16', '17', '18', '19', '20',
  '21', '22', '23', '24', '25', '26', '27', '28', '29', '30',
  '31', '32', '33', '34', '35', '36', '37', '97', '99',
]);
export type IndianStateCode = z.infer<typeof IndianStateCodeSchema>;

/**
 * GST Tax Split Structure.
 */
export const GstTaxBreakdownSchema = z.object({
  taxableAmount: z.number(),
  cgstRate: z.number(), // e.g. 0.09 (9%)
  cgstAmount: z.number(),
  sgstRate: z.number(), // e.g. 0.09 (9%)
  sgstAmount: z.number(),
  igstRate: z.number(), // e.g. 0.18 (18%)
  igstAmount: z.number(),
  totalTaxAmount: z.number(),
  totalInvoiceAmount: z.number(),
  taxType: z.enum(['intra_state', 'inter_state', 'export_zero_rated', 'exempt']),
  placeOfSupply: z.string(),
  hsnSacCode: z.string(),
});
export type GstTaxBreakdown = z.infer<typeof GstTaxBreakdownSchema>;

/**
 * GST Tax Invoice.
 */
export const GstTaxInvoiceSchema = z.object({
  invoiceNumber: z.string(), // e.g. "WAIMS/2026-27/0001"
  invoiceDate: z.string(),
  financialYear: z.string(), // e.g. "2026-27"
  seller: z.object({
    legalName: z.string(),
    tradeName: z.string(),
    gstin: z.string(),
    pan: z.string(),
    address: z.string(),
    stateCode: z.string(),
    stateName: z.string(),
    email: z.string(),
  }),
  buyer: z.object({
    name: z.string(),
    email: z.string(),
    phone: z.string().optional(),
    gstin: z.string().optional(),
    address: z.string(),
    stateCode: z.string().optional(),
    stateName: z.string().optional(),
    countryCode: z.string().default('IN'),
  }),
  items: z.array(
    z.object({
      description: z.string(),
      sacCode: z.string(),
      quantity: z.number().int().positive().default(1),
      unitPrice: z.number().nonnegative(),
      discountAmount: z.number().nonnegative().default(0),
      taxableAmount: z.number().nonnegative(),
    })
  ),
  tax: GstTaxBreakdownSchema,
  currency: CurrencySchema,
  paymentDetails: z.object({
    orderId: z.string(),
    paymentId: z.string(),
    paymentProvider: z.string(),
    paidAt: z.string(),
  }),
  digitalSealHash: z.string(), // SHA-256 integrity seal
});
export type GstTaxInvoice = z.infer<typeof GstTaxInvoiceSchema>;

/**
 * Coupon Definition.
 */
export const CouponSchema = z.object({
  code: z.string().min(3).max(20).toUpperCase(),
  description: z.string(),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.number().positive(), // e.g. 20 for 20% or 500 for ₹500
  minPurchaseInr: z.number().nonnegative().default(0),
  maxDiscountInr: z.number().optional(), // cap for percentage discounts
  validFrom: z.string(),
  validUntil: z.string(),
  usageLimit: z.number().int().positive().optional(),
  timesUsed: z.number().int().nonnegative().default(0),
  allowedPlanIds: z.array(z.string()).optional(),
  isActive: z.boolean().default(true),
});
export type Coupon = z.infer<typeof CouponSchema>;

/**
 * Subscription Status and Details.
 */
export const SubscriptionStatusSchema = z.enum([
  'trialing',
  'active',
  'past_due',
  'cancelled',
  'expired',
]);
export type SubscriptionStatus = z.infer<typeof SubscriptionStatusSchema>;

export const SubscriptionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  institutionId: z.string().optional(),
  planId: z.string(),
  status: SubscriptionStatusSchema,
  currentPeriodStart: z.string(),
  currentPeriodEnd: z.string(),
  autoRenew: z.boolean().default(true),
  quotas: z.object({
    bookProjectsLimit: z.number(),
    bookProjectsUsed: z.number(),
    aiChecksLimit: z.number(),
    aiChecksUsed: z.number(),
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Subscription = z.infer<typeof SubscriptionSchema>;
