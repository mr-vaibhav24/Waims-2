import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  PartnerWebhookEngine,
  assertSafeWebhookTargetUrl,
  sanitizeWebhookPayload,
  signWaimsWebhookPayload,
  verifyWaimsWebhookSignature,
  type WebhookActor
} from './webhook-engine';
import { InMemoryAuditStore } from '../audit';

const PARTNER_A: WebhookActor = { id: 'partner-a', role: 'institution_admin' };
const PARTNER_B: WebhookActor = { id: 'partner-b', role: 'institution_admin' };

describe('P7-T05 Partner Webhooks Engine', () => {
  let auditStore: InMemoryAuditStore;
  let engine: PartnerWebhookEngine;

  beforeEach(() => {
    auditStore = new InMemoryAuditStore();
    engine = new PartnerWebhookEngine(auditStore);
    engine.setRetryDelaysMs([0, 0, 0]);
  });

  it('blocks non-HTTPS and SSRF private/loopback target URLs', () => {
    expect(() => assertSafeWebhookTargetUrl('http://partner.example.com/hook')).toThrow(/HTTPS/i);
    expect(() => assertSafeWebhookTargetUrl('https://localhost:3000/hook')).toThrow(/loopback/i);
    expect(() => assertSafeWebhookTargetUrl('https://127.0.0.1/hook')).toThrow(/loopback/i);
    expect(() => assertSafeWebhookTargetUrl('https://169.254.169.254/latest/meta-data')).toThrow(/loopback/i);
    expect(() => assertSafeWebhookTargetUrl('https://10.0.0.5/internal')).toThrow(/loopback/i);
    expect(assertSafeWebhookTargetUrl('https://hooks.partner.edu/waims')).toBe(
      'https://hooks.partner.edu/waims'
    );
  });

  it('signs and verifies X-WAIMS-Signature with constant-time check and replay tolerance', () => {
    const body = JSON.stringify({ event: 'publication.published', id: 'p1' });
    const secret = 'whsec_test_secret_value_1234567890';
    const ts = 1_795_000_000;
    const header = signWaimsWebhookPayload(body, secret, ts);

    expect(verifyWaimsWebhookSignature(body, header, secret, { nowSec: ts + 10 }).valid).toBe(true);
    expect(verifyWaimsWebhookSignature(body + ' ', header, secret, { nowSec: ts + 10 }).valid).toBe(false);
    expect(verifyWaimsWebhookSignature(body, header, 'wrong_secret', { nowSec: ts + 10 }).valid).toBe(false);
    expect(
      verifyWaimsWebhookSignature(body, header, secret, { nowSec: ts + 600, toleranceSec: 300 }).reason
    ).toBe('timestamp_out_of_tolerance');
  });

  it('strips sensitive keys from payloads, retries failed deliveries to dead-letter, and succeeds on replay', async () => {
    const clean = sanitizeWebhookPayload({
      publicationId: 'pub-1',
      apiKey: 'should-strip',
      nested: { passwordHash: 'should-strip', title: 'Keep Me' }
    });
    expect(clean).toEqual({ publicationId: 'pub-1', nested: { title: 'Keep Me' } });

    const { subscription, signingSecret } = engine.createSubscription(PARTNER_A, {
      name: 'Library Catalog Sync',
      targetUrl: 'https://library.example.edu/waims-webhook',
      events: ['publication.published', 'qrate.issued'],
      maxRetries: 3
    });

    // Partner B cannot read/modify Partner A's webhook (OWASP A01)
    expect(() => engine.getSubscription(PARTNER_B, subscription.id)).toThrow(/permission/i);
    expect(() => engine.listDeliveries(PARTNER_B, subscription.id)).toThrow(/permission/i);

    // 1. Simulate 500 receiver failure -> retries 3x -> parked in dead_letter
    const failingFetch = vi.fn().mockResolvedValue({ ok: false, status: 503 });
    engine.setFetchImpl(failingFetch as unknown as typeof fetch);

    const [failedDelivery] = await engine.dispatchEvent('publication.published', {
      publicationId: 'pub-10',
      secretToken: 'must-not-leak'
    });
    expect(failedDelivery.status).toBe('dead_letter');
    expect(failedDelivery.attempts).toHaveLength(3);
    expect(failedDelivery.deadLetteredAt).toBeTruthy();
    expect(JSON.stringify(failedDelivery.envelope)).not.toContain('must-not-leak');

    // 2. Receiver recovers -> manual replay succeeds with verifiable HMAC header
    let receivedHeader = '';
    let receivedBody = '';
    const okFetch = vi.fn().mockImplementation(async (_url: string, init: RequestInit) => {
      const headers = init.headers as Record<string, string>;
      receivedHeader = headers['X-WAIMS-Signature'];
      receivedBody = String(init.body);
      return { ok: true, status: 200 };
    });
    engine.setFetchImpl(okFetch as unknown as typeof fetch);

    const replayed = await engine.replayDelivery(PARTNER_A, subscription.id, failedDelivery.id);
    expect(replayed.status).toBe('delivered');
    expect(verifyWaimsWebhookSignature(receivedBody, receivedHeader, signingSecret).valid).toBe(true);
    expect(auditStore.query({ action: 'webhook_delivery_replayed' })).toHaveLength(1);
  });
});
