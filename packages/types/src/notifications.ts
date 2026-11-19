import { z } from 'zod';

export const NotificationCategorySchema = z.enum([
  'security',
  'editorial',
  'commerce',
  'marketing',
  'system',
  'scheduling',
]);
export type NotificationCategory = z.infer<typeof NotificationCategorySchema>;

export const NotificationChannelSchema = z.enum(['email', 'in_app', 'whatsapp']);
export type NotificationChannel = z.infer<typeof NotificationChannelSchema>;

export const NotificationEventTypeSchema = z.enum([
  'auth.welcome',
  'auth.verify_email',
  'auth.password_reset',
  'editorial.review_assigned',
  'editorial.comment_added',
  'editorial.status_changed',
  'commerce.order_paid',
  'security.new_login',
  'security.account_locked',
  'scheduling.booking_confirmed',
  'scheduling.booking_reminder',
  'scheduling.booking_cancelled',
]);
export type NotificationEventType = z.infer<typeof NotificationEventTypeSchema>;

/**
 * Base Notification Payload.
 */
export const NotificationPayloadSchema = z.object({
  id: z.string().uuid().optional(),
  userId: z.string(),
  userEmail: z.string().email(),
  userName: z.string().optional().default('Valued Scholar'),
  event: NotificationEventTypeSchema,
  category: NotificationCategorySchema,
  title: z.string().min(1),
  message: z.string().min(1),
  actionUrl: z.string().optional(),
  actionLabel: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
  channels: z.array(NotificationChannelSchema).optional().default(['email', 'in_app']),
  createdAt: z.string().optional(),
});
export type NotificationPayload = z.input<typeof NotificationPayloadSchema>;
export type NotificationPayloadOutput = z.output<typeof NotificationPayloadSchema>;

/**
 * In-App Notification Record.
 */
export const InAppNotificationSchema = z.object({
  id: z.string().uuid(),
  userId: z.string(),
  category: NotificationCategorySchema,
  event: NotificationEventTypeSchema,
  title: z.string(),
  message: z.string(),
  actionUrl: z.string().optional(),
  actionLabel: z.string().optional(),
  isRead: z.boolean().default(false),
  readAt: z.string().nullable().optional(),
  createdAt: z.string(),
});
export type InAppNotification = z.infer<typeof InAppNotificationSchema>;

/**
 * User Notification Channel Preferences.
 */
export const NotificationPreferencesSchema = z.object({
  userId: z.string(),
  email: z.object({
    security: z.boolean().default(true),   // Mandatory security alerts
    editorial: z.boolean().default(true),  // Peer review and status changes
    commerce: z.boolean().default(true),   // Invoices and order receipts
    marketing: z.boolean().default(false), // Newsletter and promotional offers
  }),
  inApp: z.object({
    security: z.boolean().default(true),
    editorial: z.boolean().default(true),
    commerce: z.boolean().default(true),
    marketing: z.boolean().default(true),
  }),
  whatsapp: z.object({
    enabled: z.boolean().default(false),
    editorial: z.boolean().default(false),
    commerce: z.boolean().default(false),
  }),
});
export type NotificationPreferences = z.infer<typeof NotificationPreferencesSchema>;

export const E164PhoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/, 'Phone number must be in E.164 format (e.g. +919876543210)');

export const WhatsAppTemplateNameSchema = z.enum([
  'waims_booking_confirmed_v1',
  'waims_booking_reminder_v1',
  'waims_editorial_update_v1',
  'waims_commerce_receipt_v1',
  'waims_security_alert_v1'
]);
export type WhatsAppTemplateName = z.infer<typeof WhatsAppTemplateNameSchema>;

export const UpdateWhatsAppConsentRequestSchema = z.object({
  optedIn: z.boolean(),
  phoneE164: E164PhoneSchema.optional(),
  consentVersion: z.string().trim().min(1).max(32).default('dpdp-v1'),
  quietHoursEnabled: z.boolean().default(true),
  quietHoursStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default('22:00'),
  quietHoursEnd: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default('08:00'),
  timezone: z.string().trim().min(1).default('Asia/Kolkata')
});
export type UpdateWhatsAppConsentRequest = z.input<typeof UpdateWhatsAppConsentRequestSchema>;

export interface WhatsAppConsentRecord {
  userId: string;
  optedIn: boolean;
  phoneE164: string | null;
  consentVersion: string;
  consentGrantedAt: string | null;
  consentWithdrawnAt: string | null;
  consentIp: string | null;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  timezone: string;
  updatedAt: string;
}
