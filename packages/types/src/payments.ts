import { z } from 'zod';

export const PaymentProviderSchema = z.enum(['gokwik', 'paypal', 'razorpay', 'mock']);
export type PaymentProvider = z.infer<typeof PaymentProviderSchema>;

export const PaymentCurrencySchema = z.enum(['INR', 'USD', 'EUR', 'GBP']);
export type PaymentCurrency = z.infer<typeof PaymentCurrencySchema>;

export const PaymentStatusSchema = z.enum([
  'pending',
  'processing',
  'paid',
  'failed',
  'refunded',
  'expired'
]);
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;

export const CheckoutSessionRequestSchema = z.object({
  orderId: z.string(),
  userId: z.string().uuid(),
  amount: z.number().positive(),
  currency: PaymentCurrencySchema.default('INR'),
  customerEmail: z.string().email(),
  customerName: z.string().min(1),
  customerPhone: z.string().optional(),
  description: z.string(),
  redirectUrl: z.string().url(),
  provider: PaymentProviderSchema.optional()
});
export type CheckoutSessionRequest = z.infer<typeof CheckoutSessionRequestSchema>;

export const CheckoutSessionResponseSchema = z.object({
  sessionId: z.string(),
  orderId: z.string(),
  provider: PaymentProviderSchema,
  checkoutUrl: z.string(),
  rawProviderPayload: z.record(z.unknown()).optional()
});
export type CheckoutSessionResponse = z.infer<typeof CheckoutSessionResponseSchema>;

export const WebhookEventSchema = z.object({
  eventId: z.string(),
  provider: PaymentProviderSchema,
  eventType: z.string(),
  orderId: z.string(),
  status: PaymentStatusSchema,
  amount: z.number().nonnegative(),
  currency: PaymentCurrencySchema,
  transactionId: z.string(),
  timestamp: z.string().datetime().optional()
});
export type WebhookEvent = z.infer<typeof WebhookEventSchema>;

export interface PaymentAdapter {
  readonly provider: PaymentProvider;
  createCheckoutSession(req: CheckoutSessionRequest): Promise<CheckoutSessionResponse>;
  verifyWebhookSignature(rawBody: string, signature: string, secret: string): boolean;
  parseWebhook(rawBody: string): WebhookEvent;
  processRefund(orderId: string, amount: number, reason?: string): Promise<{ success: boolean; refundId: string }>;
}
