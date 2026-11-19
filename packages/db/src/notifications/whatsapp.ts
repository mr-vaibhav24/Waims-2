import {
  AppError,
  type NotificationEventType,
  type NotificationPayload,
  UpdateWhatsAppConsentRequestSchema,
  type UpdateWhatsAppConsentRequest,
  type WhatsAppConsentRecord,
  type WhatsAppTemplateName
} from '@waims/types';
import { defaultAuditStore, type InMemoryAuditStore } from '../audit';
import { defaultNotificationStore } from './store';

const EVENT_TO_TEMPLATE: Record<NotificationEventType, WhatsAppTemplateName> = {
  'auth.welcome': 'waims_editorial_update_v1',
  'auth.verify_email': 'waims_security_alert_v1',
  'auth.password_reset': 'waims_security_alert_v1',
  'editorial.review_assigned': 'waims_editorial_update_v1',
  'editorial.comment_added': 'waims_editorial_update_v1',
  'editorial.status_changed': 'waims_booking_confirmed_v1',
  'commerce.order_paid': 'waims_commerce_receipt_v1',
  'security.new_login': 'waims_security_alert_v1',
  'security.account_locked': 'waims_security_alert_v1',
  'scheduling.booking_confirmed': 'waims_booking_confirmed_v1',
  'scheduling.booking_reminder': 'waims_booking_confirmed_v1',
  'scheduling.booking_cancelled': 'waims_booking_confirmed_v1',
};

function assertValidTimeZone(tz: string): void {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date(0));
  } catch {
    throw new AppError(`Invalid IANA timezone: '${tz}'.`, 400, 'INVALID_TIMEZONE');
  }
}

function parseHmToMinutes(hm: string): number {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Checks whether a timestamp falls inside the user's configured quiet hours
 * (supports overnight spans such as 22:00 -> 08:00 in Asia/Kolkata).
 */
export function isWithinQuietHours(
  nowMs: number,
  quietStartHm: string,
  quietEndHm: string,
  timeZone: string
): boolean {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(new Date(nowMs));
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  const currentMins = (hour === 24 ? 0 : hour) * 60 + minute;

  const startMins = parseHmToMinutes(quietStartHm);
  const endMins = parseHmToMinutes(quietEndHm);

  if (startMins === endMins) return false;
  if (startMins < endMins) {
    return currentMins >= startMins && currentMins < endMins;
  }
  // Overnight quiet window (e.g. 22:00 to 08:00)
  return currentMins >= startMins || currentMins < endMins;
}

export interface WhatsAppDeliveryResult {
  sent: boolean;
  reason?:
    | 'not_opted_in'
    | 'missing_phone'
    | 'quiet_hours'
    | 'provider_not_configured'
    | 'provider_error';
  messageId?: string;
  templateName?: WhatsAppTemplateName;
}

export interface WhatsAppSentRecord {
  userId: string;
  phoneE164: string;
  templateName: WhatsAppTemplateName;
  messageId: string;
  sentAt: string;
}

/**
 * DPDP-compliant WhatsApp Consent Store (P6-T06-S3).
 * Default is strictly opted-out until explicit user consent is recorded.
 */
export class WhatsAppConsentStore {
  private records: Map<string, WhatsAppConsentRecord> = new Map();
  private readonly auditStore: InMemoryAuditStore;

  constructor(auditStore: InMemoryAuditStore = defaultAuditStore) {
    this.auditStore = auditStore;
  }

  public reset(): void {
    this.records.clear();
  }

  public getConsent(userId: string): WhatsAppConsentRecord {
    const existing = this.records.get(userId);
    if (existing) return { ...existing };
    return {
      userId,
      optedIn: false,
      phoneE164: null,
      consentVersion: 'dpdp-v1',
      consentGrantedAt: null,
      consentWithdrawnAt: null,
      consentIp: null,
      quietHoursEnabled: true,
      quietHoursStart: '22:00',
      quietHoursEnd: '08:00',
      timezone: 'Asia/Kolkata',
      updatedAt: new Date().toISOString()
    };
  }

  public updateConsent(
    userId: string,
    rawInput: UpdateWhatsAppConsentRequest,
    meta?: { ipAddress?: string }
  ): WhatsAppConsentRecord {
    const parsed = UpdateWhatsAppConsentRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }

    const input = parsed.data;
    assertValidTimeZone(input.timezone);

    const existing = this.getConsent(userId);
    const phone = input.phoneE164 ?? existing.phoneE164;
    if (input.optedIn && !phone) {
      throw new AppError(
        'A valid E.164 phone number (e.g. +919876543210) is required to opt in to WhatsApp notifications.',
        400,
        'PHONE_REQUIRED'
      );
    }

    const now = new Date().toISOString();
    const record: WhatsAppConsentRecord = {
      userId,
      optedIn: input.optedIn,
      phoneE164: input.optedIn ? phone : existing.phoneE164,
      consentVersion: input.consentVersion,
      consentGrantedAt: input.optedIn ? now : existing.consentGrantedAt,
      consentWithdrawnAt: input.optedIn ? null : now,
      consentIp: meta?.ipAddress ?? existing.consentIp,
      quietHoursEnabled: input.quietHoursEnabled,
      quietHoursStart: input.quietHoursStart,
      quietHoursEnd: input.quietHoursEnd,
      timezone: input.timezone,
      updatedAt: now
    };

    this.records.set(userId, record);

    // Sync WhatsApp flag in general notification preferences
    defaultNotificationStore.updatePreferences(userId, {
      whatsapp: {
        enabled: record.optedIn,
        editorial: record.optedIn,
        commerce: record.optedIn
      }
    });

    this.auditStore.append({
      actorId: userId,
      action: input.optedIn ? 'whatsapp_consent_granted' : 'whatsapp_consent_withdrawn',
      entityType: 'whatsapp_consent',
      entityId: userId,
      metadata: {
        consentVersion: record.consentVersion,
        quietHoursEnabled: record.quietHoursEnabled,
        timezone: record.timezone
      },
      ipAddress: meta?.ipAddress
    });

    return { ...record };
  }

  public withdrawConsent(userId: string, meta?: { ipAddress?: string }): WhatsAppConsentRecord {
    return this.updateConsent(userId, { optedIn: false }, meta);
  }
}

export const defaultWhatsAppConsentStore = new WhatsAppConsentStore();

/**
 * Meta WhatsApp Business Cloud API Adapter (P6-T06-S2).
 * - Server-side credentials only (WHATSAPP_CLOUD_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID)
 * - Strictly refuses to send without explicit DPDP opt-in
 * - Respects quiet hours for non-security alerts
 * - Returns failure status cleanly so NotificationService falls back to email
 */
export class WhatsAppChannelAdapter {
  private static sentMessages: WhatsAppSentRecord[] = [];
  private static fetchImpl: typeof fetch = fetch;

  public static setFetchImpl(fn: typeof fetch): void {
    WhatsAppChannelAdapter.fetchImpl = fn;
  }

  public static reset(): void {
    WhatsAppChannelAdapter.sentMessages = [];
    WhatsAppChannelAdapter.fetchImpl = fetch;
  }

  public static getSentMessages(): WhatsAppSentRecord[] {
    return [...WhatsAppChannelAdapter.sentMessages];
  }

  public static async send(
    payload: NotificationPayload,
    options?: { consentStore?: WhatsAppConsentStore; nowMs?: number }
  ): Promise<WhatsAppDeliveryResult> {
    const store = options?.consentStore ?? defaultWhatsAppConsentStore;
    const consent = store.getConsent(payload.userId);

    // Hard DPDP rule: NEVER send a WhatsApp message without explicit opt-in
    if (!consent.optedIn) {
      return { sent: false, reason: 'not_opted_in' };
    }

    if (!consent.phoneE164) {
      return { sent: false, reason: 'missing_phone' };
    }

    // Quiet hours enforcement for non-security categories
    const nowMs = options?.nowMs ?? Date.now();
    if (
      payload.category !== 'security' &&
      consent.quietHoursEnabled &&
      isWithinQuietHours(nowMs, consent.quietHoursStart, consent.quietHoursEnd, consent.timezone)
    ) {
      return { sent: false, reason: 'quiet_hours' };
    }

    const accessToken = process.env.WHATSAPP_CLOUD_ACCESS_TOKEN?.trim();
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
    if (!accessToken || !phoneNumberId) {
      return { sent: false, reason: 'provider_not_configured' };
    }

    const templateName = EVENT_TO_TEMPLATE[payload.event] ?? 'waims_editorial_update_v1';
    const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`;

    try {
      const response = await WhatsAppChannelAdapter.fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: consent.phoneE164.replace(/^\+/, ''),
          type: 'template',
          template: {
            name: templateName,
            language: { code: 'en' },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: payload.title.slice(0, 120) },
                  { type: 'text', text: payload.message.slice(0, 400) }
                ]
              }
            ]
          }
        })
      });

      if (!response.ok) {
        return { sent: false, reason: 'provider_error', templateName };
      }

      const data = (await response.json()) as { messages?: Array<{ id?: string }> };
      const messageId = data.messages?.[0]?.id || `wa-${Date.now()}`;
      WhatsAppChannelAdapter.sentMessages.push({
        userId: payload.userId,
        phoneE164: consent.phoneE164,
        templateName,
        messageId,
        sentAt: new Date(nowMs).toISOString()
      });

      return { sent: true, messageId, templateName };
    } catch {
      return { sent: false, reason: 'provider_error', templateName };
    }
  }
}
