import { z } from 'zod';

export const PartnerWebhookEventTypeSchema = z.enum([
  'publication.published',
  'qrate.issued',
  'nomination.approved',
  'payment.completed',
  'certificate.issued'
]);
export type PartnerWebhookEventType = z.infer<typeof PartnerWebhookEventTypeSchema>;

export const WebhookDeliveryStatusSchema = z.enum([
  'pending',
  'delivered',
  'retrying',
  'dead_letter'
]);
export type WebhookDeliveryStatus = z.infer<typeof WebhookDeliveryStatusSchema>;

export interface WebhookEventEnvelope {
  id: string;
  event: PartnerWebhookEventType;
  apiVersion: '2026-11';
  createdAt: string;
  data: Record<string, unknown>;
}

export interface PartnerWebhookSubscription {
  id: string;
  ownerId: string;
  name: string;
  targetUrl: string;
  events: PartnerWebhookEventType[];
  secretPreview: string;
  isActive: boolean;
  maxRetries: number;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookDeliveryAttempt {
  attempt: number;
  attemptedAt: string;
  httpStatus: number | null;
  succeeded: boolean;
  errorCode?: string;
}

export interface WebhookDeliveryRecord {
  id: string;
  subscriptionId: string;
  ownerId: string;
  event: PartnerWebhookEventType;
  targetUrl: string;
  envelope: WebhookEventEnvelope;
  status: WebhookDeliveryStatus;
  attempts: WebhookDeliveryAttempt[];
  lastHttpStatus: number | null;
  createdAt: string;
  deliveredAt: string | null;
  deadLetteredAt: string | null;
}

export const CreateWebhookSubscriptionRequestSchema = z.object({
  name: z.string().trim().min(2).max(120),
  targetUrl: z.string().trim().url().max(500),
  events: z.array(PartnerWebhookEventTypeSchema).min(1).max(10),
  maxRetries: z.number().int().min(1).max(5).default(3)
});
export type CreateWebhookSubscriptionRequest = z.input<typeof CreateWebhookSubscriptionRequestSchema>;

export const UpdateWebhookSubscriptionRequestSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  targetUrl: z.string().trim().url().max(500).optional(),
  events: z.array(PartnerWebhookEventTypeSchema).min(1).max(10).optional(),
  isActive: z.boolean().optional()
});
export type UpdateWebhookSubscriptionRequest = z.input<typeof UpdateWebhookSubscriptionRequestSchema>;

export const ReplayWebhookDeliveryRequestSchema = z.object({
  deliveryId: z.string().trim().min(1)
});
export type ReplayWebhookDeliveryRequest = z.input<typeof ReplayWebhookDeliveryRequestSchema>;
