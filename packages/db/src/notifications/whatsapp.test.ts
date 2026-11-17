import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { NotificationPayload } from '@waims/types';
import {
  isWithinQuietHours,
  defaultWhatsAppConsentStore,
  WhatsAppChannelAdapter
} from './whatsapp';
import { NotificationService } from './service';
import { EmailChannelAdapter } from './email';
import { defaultNotificationStore } from './store';
import { defaultAuditStore } from '../audit';

const TEST_USER_ID = '11111111-1111-4111-8111-111111111111';

function buildPayload(overrides?: Partial<NotificationPayload>): NotificationPayload {
  return {
    userId: TEST_USER_ID,
    userEmail: 'author@example.edu',
    userName: 'Author One',
    event: 'editorial.status_changed',
    category: 'editorial',
    title: 'Booking Confirmed',
    message: 'Your consultation booking for tomorrow at 11:00 IST is confirmed.',
    channels: ['whatsapp'],
    ...overrides
  };
}

describe('P6-T06 WhatsApp Notifications Channel', () => {
  const origToken = process.env.WHATSAPP_CLOUD_ACCESS_TOKEN;
  const origPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  beforeEach(() => {
    defaultWhatsAppConsentStore.reset();
    WhatsAppChannelAdapter.reset();
    EmailChannelAdapter.reset();
    defaultNotificationStore.reset();
    delete process.env.WHATSAPP_CLOUD_ACCESS_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
  });

  afterEach(() => {
    if (origToken !== undefined) process.env.WHATSAPP_CLOUD_ACCESS_TOKEN = origToken;
    else delete process.env.WHATSAPP_CLOUD_ACCESS_TOKEN;
    if (origPhoneId !== undefined) process.env.WHATSAPP_PHONE_NUMBER_ID = origPhoneId;
    else delete process.env.WHATSAPP_PHONE_NUMBER_ID;
  });

  it('defaults to strictly opted-out and never sends WhatsApp messages without explicit consent', async () => {
    process.env.WHATSAPP_CLOUD_ACCESS_TOKEN = 'test-token-123';
    process.env.WHATSAPP_PHONE_NUMBER_ID = '1234567890';
    const mockFetch = vi.fn();
    WhatsAppChannelAdapter.setFetchImpl(mockFetch as unknown as typeof fetch);

    const consent = defaultWhatsAppConsentStore.getConsent(TEST_USER_ID);
    expect(consent.optedIn).toBe(false);
    expect(consent.phoneE164).toBeNull();

    const result = await WhatsAppChannelAdapter.send(buildPayload());
    expect(result).toEqual({ sent: false, reason: 'not_opted_in' });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('requires valid E.164 phone to opt in and audits consent grant & withdrawal (DPDP)', () => {
    expect(() =>
      defaultWhatsAppConsentStore.updateConsent(TEST_USER_ID, {
        optedIn: true,
        consentVersion: 'dpdp-v1',
        quietHoursEnabled: true,
        quietHoursStart: '22:00',
        quietHoursEnd: '08:00',
        timezone: 'Asia/Kolkata'
      })
    ).toThrow(/E\.164/i);

    const granted = defaultWhatsAppConsentStore.updateConsent(
      TEST_USER_ID,
      {
        optedIn: true,
        phoneE164: '+919876543210',
        consentVersion: 'dpdp-v1',
        quietHoursEnabled: true,
        quietHoursStart: '22:00',
        quietHoursEnd: '08:00',
        timezone: 'Asia/Kolkata'
      },
      { ipAddress: '203.0.113.10' }
    );
    expect(granted.optedIn).toBe(true);
    expect(granted.phoneE164).toBe('+919876543210');
    expect(granted.consentGrantedAt).toBeTruthy();
    expect(granted.consentWithdrawnAt).toBeNull();
    expect(granted.consentIp).toBe('203.0.113.10');

    const withdrawn = defaultWhatsAppConsentStore.withdrawConsent(TEST_USER_ID, {
      ipAddress: '203.0.113.10'
    });
    expect(withdrawn.optedIn).toBe(false);
    expect(withdrawn.consentWithdrawnAt).toBeTruthy();

    const logs = defaultAuditStore.query({
      entityType: 'whatsapp_consent',
      entityId: TEST_USER_ID
    });
    expect(logs.map((l) => l.action)).toContain('whatsapp_consent_granted');
    expect(logs.map((l) => l.action)).toContain('whatsapp_consent_withdrawn');
  });

  it('enforces overnight quiet hours (22:00-08:00 Asia/Kolkata) for non-security alerts while allowing security alerts', async () => {
    // 2026-11-18T17:30:00Z = 23:00 IST (inside 22:00-08:00 quiet window)
    const lateNightIstMs = Date.parse('2026-11-18T17:30:00Z');
    // 2026-11-18T05:30:00Z = 11:00 IST (outside quiet window)
    const daytimeIstMs = Date.parse('2026-11-18T05:30:00Z');

    expect(isWithinQuietHours(lateNightIstMs, '22:00', '08:00', 'Asia/Kolkata')).toBe(true);
    expect(isWithinQuietHours(daytimeIstMs, '22:00', '08:00', 'Asia/Kolkata')).toBe(false);

    defaultWhatsAppConsentStore.updateConsent(TEST_USER_ID, {
      optedIn: true,
      phoneE164: '+919876543210',
      consentVersion: 'dpdp-v1',
      quietHoursEnabled: true,
      quietHoursStart: '22:00',
      quietHoursEnd: '08:00',
      timezone: 'Asia/Kolkata'
    });

    process.env.WHATSAPP_CLOUD_ACCESS_TOKEN = 'test-token-123';
    process.env.WHATSAPP_PHONE_NUMBER_ID = '9988776655';
    WhatsAppChannelAdapter.setFetchImpl(
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ messages: [{ id: 'wamid.sec.1' }] })
      }) as unknown as typeof fetch
    );

    const editorialDuringQuiet = await WhatsAppChannelAdapter.send(buildPayload(), {
      nowMs: lateNightIstMs
    });
    expect(editorialDuringQuiet).toEqual({ sent: false, reason: 'quiet_hours' });

    const securityDuringQuiet = await WhatsAppChannelAdapter.send(
      buildPayload({
        event: 'security.new_login',
        category: 'security',
        title: 'New sign-in detected'
      }),
      { nowMs: lateNightIstMs }
    );
    expect(securityDuringQuiet.sent).toBe(true);
    expect(securityDuringQuiet.messageId).toBe('wamid.sec.1');
    expect(securityDuringQuiet.templateName).toBe('waims_security_alert_v1');
  });

  it('sends via Meta Cloud API v21.0 with approved template when opted in during daytime', async () => {
    const daytimeIstMs = Date.parse('2026-11-18T05:30:00Z');
    defaultWhatsAppConsentStore.updateConsent(TEST_USER_ID, {
      optedIn: true,
      phoneE164: '+919876543210',
      consentVersion: 'dpdp-v1',
      quietHoursEnabled: true,
      quietHoursStart: '22:00',
      quietHoursEnd: '08:00',
      timezone: 'Asia/Kolkata'
    });

    process.env.WHATSAPP_CLOUD_ACCESS_TOKEN = 'meta-live-token';
    process.env.WHATSAPP_PHONE_NUMBER_ID = '5544332211';

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ messages: [{ id: 'wamid.HBgM123' }] })
    });
    WhatsAppChannelAdapter.setFetchImpl(mockFetch as unknown as typeof fetch);

    const res = await NotificationService.notify(buildPayload(), { nowMs: daytimeIstMs });
    expect(res.success).toBe(true);
    expect(res.channelsSent).toEqual(['whatsapp']);
    expect(res.skippedChannels).toEqual([]);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('https://graph.facebook.com/v21.0/5544332211/messages');
    expect(init.headers.Authorization).toBe('Bearer meta-live-token');
    const body = JSON.parse(init.body);
    expect(body.to).toBe('919876543210');
    expect(body.type).toBe('template');
    expect(body.template.name).toBe('waims_booking_confirmed_v1');

    // No redundant email fallback when WhatsApp succeeded
    expect(EmailChannelAdapter.getSentEmails()).toHaveLength(0);
    expect(WhatsAppChannelAdapter.getSentMessages()).toHaveLength(1);
  });

  it('automatically falls back to email when WhatsApp fails, is unconfigured, or user is not opted in', async () => {
    const daytimeIstMs = Date.parse('2026-11-18T05:30:00Z');

    // Case 1: User not opted in -> WhatsApp skipped, email fallback sent
    const res1 = await NotificationService.notify(buildPayload(), { nowMs: daytimeIstMs });
    expect(res1.success).toBe(true);
    expect(res1.channelsSent).toEqual(['email (whatsapp-fallback)']);
    expect(res1.skippedChannels).toEqual(['whatsapp (not_opted_in)']);
    expect(EmailChannelAdapter.getSentEmails()).toHaveLength(1);

    // Case 2: User opted in, provider returns 500 -> automatic email fallback
    EmailChannelAdapter.reset();
    defaultWhatsAppConsentStore.updateConsent(TEST_USER_ID, {
      optedIn: true,
      phoneE164: '+919876543210',
      consentVersion: 'dpdp-v1',
      quietHoursEnabled: true,
      quietHoursStart: '22:00',
      quietHoursEnd: '08:00',
      timezone: 'Asia/Kolkata'
    });
    process.env.WHATSAPP_CLOUD_ACCESS_TOKEN = 'meta-live-token';
    process.env.WHATSAPP_PHONE_NUMBER_ID = '5544332211';
    WhatsAppChannelAdapter.setFetchImpl(
      vi.fn().mockResolvedValue({ ok: false, status: 500 }) as unknown as typeof fetch
    );

    const res2 = await NotificationService.notify(buildPayload(), { nowMs: daytimeIstMs });
    expect(res2.success).toBe(true);
    expect(res2.channelsSent).toEqual(['email (whatsapp-fallback)']);
    expect(res2.skippedChannels).toEqual(['whatsapp (provider_error)']);
    expect(EmailChannelAdapter.getSentEmails()).toHaveLength(1);
  });
});
