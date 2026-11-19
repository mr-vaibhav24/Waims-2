import { describe, expect, it, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import {
  defaultPaymentEngine,
  defaultPublishingAgreementStore,
  RazorpayPaymentAdapter,
} from '@waims/db';
import { POST as webhookRoute } from './webhook/[provider]/route';

describe('S2: Live Payments & Razorpay Test Flow (P2-T29 publish gate)', () => {
  const webhookSecret = 'test_rzp_webhook_secret_key_2026';
  const adapter = new RazorpayPaymentAdapter();

  beforeEach(() => {
    process.env.RAZORPAY_WEBHOOK_SECRET = webhookSecret;
  });

  it('Razorpay adapter creates order with paise conversion and checkout parameters', async () => {
    const orderId = `pub_test_${Date.now()}`;
    const session = await adapter.createCheckoutSession({
      orderId,
      userId: 'author-test-1',
      amount: 4999.0, // INR 4,999
      currency: 'INR',
      customerEmail: 'author@waims.internal',
      customerName: 'Test Author',
      description: 'Standard Publishing Package',
      redirectUrl: 'http://localhost:3000/studio',
      provider: 'razorpay',
    });

    expect(session.provider).toBe('razorpay');
    expect(session.orderId).toBe(orderId);
    expect(session.sessionId).toBeDefined();
    expect(session.checkoutUrl).toContain('order_id=');

    const payload = session.rawProviderPayload as Record<string, unknown>;
    expect(payload.amount).toBe(499900); // 4999.00 * 100 paise
    expect(payload.currency).toBe('INR');
  });

  it('webhook route /api/payments/webhook/razorpay rejects bad signature with 401', async () => {
    const body = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_rzp_mock_1',
            order_id: 'pub_bad_sig_order',
            amount: 500000,
            currency: 'INR',
          },
        },
      },
    });

    const req = new NextRequest('http://localhost:3000/api/payments/webhook/razorpay', {
      method: 'POST',
      headers: {
        'x-razorpay-signature': 'invalid_forged_signature',
        'content-type': 'application/json',
      },
      body,
    });

    const res = await webhookRoute(req, {
      params: Promise.resolve({ provider: 'razorpay' }),
    });

    expect(res.status).toBe(401);
  });

  it('full E2E flow: create checkout -> signature-verified webhook -> completeCheckoutAndPublish succeeds', async () => {
    const authorId = `author_${Date.now()}`;
    const actor = { id: authorId, name: 'Author S2', role: 'author' };
    const submissionId = `sub_${Date.now()}`;
    const publicationId = `publ_${Date.now()}`;

    // 1. Seed approved submission and accepted agreement
    defaultPublishingAgreementStore.registerSubmissionContext({
      submissionId,
      publicationId,
      title: 'DEMO · Live Payment Book',
      authorId,
      approved: true,
    });

    const activeAgreement = defaultPublishingAgreementStore.getActiveAgreement();
    defaultPublishingAgreementStore.acceptAgreement(
      submissionId,
      { agreementVersion: activeAgreement.version, accepted: true },
      actor
    );

    // 2. Start payment session
    const orderId = `pub_${crypto.randomUUID()}`;
    const totalAmount = 5899; // 4999 + 18% GST (900)

    await defaultPaymentEngine.createCheckout({
      orderId,
      userId: authorId,
      amount: totalAmount,
      currency: 'INR',
      customerEmail: 'author@test.in',
      customerName: actor.name,
      description: 'Publishing Package Standard',
      redirectUrl: 'http://localhost:3000/studio',
      provider: 'razorpay',
    });

    // 3. Before webhook, publication MUST be refused with 402
    await expect(
      defaultPublishingAgreementStore.completeCheckoutAndPublish(
        submissionId,
        { planId: 'individual_author', paymentReference: orderId },
        actor
      )
    ).rejects.toThrow();

    // 4. Simulate real Razorpay webhook with valid HMAC signature
    const webhookPayload = JSON.stringify({
      event: 'payment.captured',
      event_id: `rzp_evt_${Date.now()}`,
      payload: {
        payment: {
          entity: {
            id: `pay_${Date.now()}`,
            amount: totalAmount * 100, // paise
            currency: 'INR',
            notes: {
              order_id: orderId,
            },
          },
        },
      },
    });

    const validSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(webhookPayload)
      .digest('hex');

    const webhookReq = new NextRequest('http://localhost:3000/api/payments/webhook/razorpay', {
      method: 'POST',
      headers: {
        'x-razorpay-signature': validSig,
        'content-type': 'application/json',
      },
      body: webhookPayload,
    });

    const webhookRes = await webhookRoute(webhookReq, {
      params: Promise.resolve({ provider: 'razorpay' }),
    });

    expect(webhookRes.status).toBe(200);
    const webhookData = await webhookRes.json();
    expect(webhookData.status).toBe('paid');
    expect(webhookData.orderId).toBe(orderId);

    // 5. Now completeCheckoutAndPublish MUST succeed!
    const publishedOrder = await defaultPublishingAgreementStore.completeCheckoutAndPublish(
      submissionId,
      { planId: 'individual_author', paymentReference: orderId },
      actor
    );

    expect(publishedOrder.status).toBe('published');
    expect(publishedOrder.paymentReference).toBe(orderId);
    expect(publishedOrder.totalAmountInr).toBe(totalAmount);

    // 6. Hard gate: reusing the same paymentReference on another book MUST be refused with 402
    const secondSubId = `sub_reuse_${Date.now()}`;
    defaultPublishingAgreementStore.registerSubmissionContext({
      submissionId: secondSubId,
      publicationId: `publ_reuse_${Date.now()}`,
      title: 'Attempting to reuse paid reference',
      authorId,
      approved: true,
    });

    defaultPublishingAgreementStore.acceptAgreement(
      secondSubId,
      { agreementVersion: activeAgreement.version, accepted: true },
      actor
    );

    await expect(
      defaultPublishingAgreementStore.completeCheckoutAndPublish(
        secondSubId,
        { planId: 'individual_author', paymentReference: orderId },
        actor
      )
    ).rejects.toThrow();
  });
});
