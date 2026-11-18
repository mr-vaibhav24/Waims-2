import { z } from 'zod';

export const MembershipPlanIntervalSchema = z.enum(['monthly', 'yearly']);
export type MembershipPlanInterval = z.infer<typeof MembershipPlanIntervalSchema>;

export const MembershipPlanSchema = z.object({
  id: z.string(),
  name: z.string(),
  badge: z.string().optional(),
  description: z.string(),
  interval: MembershipPlanIntervalSchema,
  priceInr: z.number().nonnegative(),
  priceUsd: z.number().nonnegative(),
  features: z.array(z.string()),
  sacCode: z.string().default('998431'),
  isActive: z.boolean().default(true),
});
export type MembershipPlan = z.infer<typeof MembershipPlanSchema>;

export const MembershipStatusSchema = z.enum([
  'active',
  'past_due',
  'cancelled',
  'expired',
]);
export type MembershipStatus = z.infer<typeof MembershipStatusSchema>;

export const MembershipInvoiceSchema = z.object({
  invoiceId: z.string(),
  amount: z.number().nonnegative(),
  currency: z.enum(['INR', 'USD']),
  status: z.enum(['paid', 'failed']),
  date: z.string(),
  downloadUrl: z.string().optional(),
});
export type MembershipInvoice = z.infer<typeof MembershipInvoiceSchema>;

export const MembershipSubscriptionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  planId: z.string(),
  status: MembershipStatusSchema,
  currency: z.enum(['INR', 'USD']),
  currentPeriodStart: z.string(),
  currentPeriodEnd: z.string(),
  gracePeriodEnd: z.string().optional(),
  cancelAtPeriodEnd: z.boolean().default(false),
  paymentProvider: z.enum(['razorpay', 'paypal', 'stripe', 'manual']),
  externalSubscriptionId: z.string().optional(),
  failedPaymentAttempts: z.number().default(0),
  invoices: z.array(MembershipInvoiceSchema).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type MembershipSubscription = z.infer<typeof MembershipSubscriptionSchema>;

export const BookAccessLevelSchema = z.enum(['free', 'paid']);
export type BookAccessLevel = z.infer<typeof BookAccessLevelSchema>;

export const BookAccessConfigSchema = z.object({
  bookId: z.string(),
  accessLevel: BookAccessLevelSchema.default('paid'),
  previewChapterId: z.string(),
  allowSampleAudio: z.boolean().default(true),
  priceInr: z.number().optional(),
  priceUsd: z.number().optional(),
});
export type BookAccessConfig = z.infer<typeof BookAccessConfigSchema>;

export const AccessCheckReasonSchema = z.enum([
  'free_book',
  'author_owner',
  'editorial_admin',
  'active_member',
  'grace_period',
  'preview_chapter',
  'membership_required',
  'content_not_found',
]);
export type AccessCheckReason = z.infer<typeof AccessCheckReasonSchema>;

export const AccessCheckResultSchema = z.object({
  allowed: boolean(),
  reason: AccessCheckReasonSchema,
  bookId: z.string(),
  chapterId: z.string().optional(),
  previewChapterId: z.string().optional(),
  requiresPlan: z.string().optional(),
  message: z.string().optional(),
});
function boolean() {
  return z.boolean();
}
export type AccessCheckResult = z.infer<typeof AccessCheckResultSchema>;

export const PDFWatermarkConfigSchema = z.object({
  userId: z.string(),
  userEmail: z.string(),
  userName: z.string(),
  bookId: z.string(),
  bookTitle: z.string(),
  watermarkText: z.string(),
  userHash: z.string(),
  downloadedAt: z.string(),
});
export type PDFWatermarkConfig = z.infer<typeof PDFWatermarkConfigSchema>;

