import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultWebhookEngine } from '@waims/db';
import { GET as listWebhooks, POST as createWebhook } from './route';
import { GET as getDeliveries } from './[id]/deliveries/route';
import { POST as replayWebhook } from './[id]/replay/route';

function makeReq(url: string, method: string, options?: { cookie?: string; body?: unknown }): NextRequest {
  const headers = new Headers();
  if (options?.body !== undefined) headers.set('content-type', 'application/json');
  headers.set('x-forwarded-for', '198.51.100.120');
  if (options?.cookie) headers.set('cookie', `waims_session=${options.cookie}`);
  return new NextRequest(url, {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined
  });
}

describe('API /api/webhooks (P7-T05 E2E)', () => {
  let partnerAToken: string;
  let partnerBToken: string;
  let seq = 0;

  beforeEach(async () => {
    seq += 1;
    defaultWebhookEngine.reset();
    defaultWebhookEngine.setRetryDelaysMs([0, 0, 0]);
    const suffix = `${seq}-${Date.now()}`;

    const reg = async (prefix: string) => {
      const email = `${prefix}-${suffix}@partner.edu`;
      await defaultAuthEngine.register({
        email,
        password: 'Password123!',
        name: `${prefix} Partner`,
        role: 'institution_admin'
      });
      const login = await defaultAuthEngine.login({ email, password: 'Password123!' });
      return login.sessionToken!;
    };

    partnerAToken = await reg('wh-a');
    partnerBToken = await reg('wh-b');
  });

  it('creates webhook, blocks SSRF URLs, enforces partner A01 isolation, logs dead-letter & replays', async () => {
    const ssrfRes = await createWebhook(
      makeReq('http://localhost:3000/api/webhooks', 'POST', {
        cookie: partnerAToken,
        body: {
          name: 'Bad Local Hook',
          targetUrl: 'https://127.0.0.1/steal',
          events: ['publication.published']
        }
      })
    );
    expect(ssrfRes.status).toBe(400);

    const createRes = await createWebhook(
      makeReq('http://localhost:3000/api/webhooks', 'POST', {
        cookie: partnerAToken,
        body: {
          name: 'Partner Indexer',
          targetUrl: 'https://partner.example.edu/webhooks/waims',
          events: ['publication.published']
        }
      })
    );
    expect(createRes.status).toBe(201);
    const { subscription, signingSecret } = await createRes.json();
    expect(signingSecret).toMatch(/^whsec_/);

    // Partner B gets 403 on deliveries
    const forbidden = await getDeliveries(
      makeReq(`http://localhost:3000/api/webhooks/${subscription.id}/deliveries`, 'GET', {
        cookie: partnerBToken
      }),
      { params: Promise.resolve({ id: subscription.id }) }
    );
    expect(forbidden.status).toBe(403);

    // Dispatch fails -> dead letter -> replay succeeds
    defaultWebhookEngine.setFetchImpl(vi.fn().mockResolvedValue({ ok: false, status: 500 }) as unknown as typeof fetch);
    const [dlq] = await defaultWebhookEngine.dispatchEvent('publication.published', { id: 'p-1' });
    expect(dlq.status).toBe('dead_letter');

    defaultWebhookEngine.setFetchImpl(vi.fn().mockResolvedValue({ ok: true, status: 200 }) as unknown as typeof fetch);
    const replayRes = await replayWebhook(
      makeReq(`http://localhost:3000/api/webhooks/${subscription.id}/replay`, 'POST', {
        cookie: partnerAToken,
        body: { deliveryId: dlq.id }
      }),
      { params: Promise.resolve({ id: subscription.id }) }
    );
    expect(replayRes.status).toBe(200);
    const replayBody = await replayRes.json();
    expect(replayBody.delivery.status).toBe('delivered');

    const listRes = await listWebhooks(
      makeReq('http://localhost:3000/api/webhooks', 'GET', { cookie: partnerAToken })
    );
    expect((await listRes.json()).subscriptions).toHaveLength(1);
  });
});
