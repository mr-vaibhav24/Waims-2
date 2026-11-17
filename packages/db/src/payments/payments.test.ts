import { describe, it, expect, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import {
  GoKwikPaymentAdapter,
  PayPalPaymentAdapter,
  RazorpayPaymentAdapter,
  routePaymentGateway,
  PaymentEngine
} from './index';

describe('P2-T17 Payment Adapter Engine', () => {
  const secretKey = 'test_webhook_secret_key_123';

  describe('GoKwik Payment Adapter', () => {
    const adapter = new GoKwikPaymentAdapter();

    it('creates checkout session with correct parameters', async () => {
      const res = await adapter.createCheckoutSession({
        orderId: 'ord_gk_001',
        userId: '11111111-1111-1111-1111-111111111111',
        amount: 499.00,
        currency: 'INR',
        customerEmail: 'buyer@test.in',
        customerName: 'Aarav Kumar',
        description: 'Academic Book: Vedic Math',
        redirectUrl: 'https://waims.org/checkout/success'
      });

      expect(res.provider).toBe('gokwik');
      expect(res.orderId).toBe('ord_gk_001');
      expect(res.checkoutUrl).toContain('checkout.gokwik.co');
    });

    it('verifies valid HMAC-SHA256 signature and rejects forged signatures', () => {
      const payload = JSON.stringify({ event: 'order.paid', order_id: 'ord_gk_001', amount: 499 });
      const validSig = crypto.createHmac('sha256', secretKey).update(payload).digest('hex'); // nosemgrep: javascript.lang.security.audit.hardcoded-hmac-key.hardcoded-hmac-key -- test-only key

      expect(adapter.verifyWebhookSignature(payload, validSig, secretKey)).toBe(true);
      expect(adapter.verifyWebhookSignature(payload, 'forged_fake_signature', secretKey)).toBe(false);
      expect(adapter.verifyWebhookSignature(payload, '', secretKey)).toBe(false);
    });

    it('parses GoKwik webhook payload correctly', () => {
      const payload = JSON.stringify({
        event: 'order.paid',
        order_id: 'ord_gk_001',
        amount: 499,
        payment_id: 'pay_gk_999'
      });

      const evt = adapter.parseWebhook(payload);
      expect(evt.provider).toBe('gokwik');
      expect(evt.orderId).toBe('ord_gk_001');
      expect(evt.status).toBe('paid');
      expect(evt.amount).toBe(499);
      expect(evt.transactionId).toBe('pay_gk_999');
    });
  });

  describe('PayPal Payment Adapter', () => {
    const adapter = new PayPalPaymentAdapter();

    it('creates PayPal checkout session in USD', async () => {
      const res = await adapter.createCheckoutSession({
        orderId: 'ord_pp_002',
        userId: '22222222-2222-2222-2222-222222222222',
        amount: 29.99,
        currency: 'USD',
        customerEmail: 'intl@university.edu',
        customerName: 'Prof. Miller',
        description: 'International Paper: Quantum AI',
        redirectUrl: 'https://waims.org/checkout/success'
      });

      expect(res.provider).toBe('paypal');
      expect(res.checkoutUrl).toContain('sandbox.paypal.com');
    });

    it('parses PayPal webhook payload correctly', () => {
      const payload = JSON.stringify({
        id: 'WH-PP-12345',
        event_type: 'PAYMENT.CAPTURE.COMPLETED',
        resource: {
          id: 'CAP-777',
          custom_id: 'ord_pp_002',
          amount: { value: '29.99', currency_code: 'USD' }
        }
      });

      const evt = adapter.parseWebhook(payload);
      expect(evt.provider).toBe('paypal');
      expect(evt.orderId).toBe('ord_pp_002');
      expect(evt.status).toBe('paid');
      expect(evt.amount).toBe(29.99);
      expect(evt.transactionId).toBe('CAP-777');
    });
  });

  describe('Razorpay Payment Adapter (Fallback & Subscriptions)', () => {
    const adapter = new RazorpayPaymentAdapter();

    it('creates Razorpay order with amount in paise', async () => {
      const res = await adapter.createCheckoutSession({
        orderId: 'ord_rzp_003',
        userId: '33333333-3333-3333-3333-333333333333',
        amount: 999.00,
        currency: 'INR',
        customerEmail: 'sub@library.in',
        customerName: 'Oxford Library',
        description: 'Annual Institutional Access',
        redirectUrl: 'https://waims.org/checkout/success'
      });

      expect(res.provider).toBe('razorpay');
      expect((res.rawProviderPayload as any).amount).toBe(99900);
    });

    it('verifies Razorpay HMAC-SHA256 signature', () => {
      const payload = JSON.stringify({ event: 'payment.captured', order_id: 'ord_rzp_003' });
      const validSig = crypto.createHmac('sha256', secretKey).update(payload).digest('hex'); // nosemgrep: javascript.lang.security.audit.hardcoded-hmac-key.hardcoded-hmac-key -- test-only key

      expect(adapter.verifyWebhookSignature(payload, validSig, secretKey)).toBe(true);
      expect(adapter.verifyWebhookSignature(payload, 'bad_sig', secretKey)).toBe(false);
    });
  });

  describe('Gateway Routing Strategy', () => {
    it('routes domestic one-off payments to GoKwik', () => {
      expect(routePaymentGateway('INR', false)).toBe('gokwik');
    });

    it('routes domestic subscriptions to Razorpay', () => {
      expect(routePaymentGateway('INR', true)).toBe('razorpay');
    });

    it('routes international currencies to PayPal', () => {
      expect(routePaymentGateway('USD', false)).toBe('paypal');
      expect(routePaymentGateway('EUR', true)).toBe('paypal');
      expect(routePaymentGateway('GBP', false)).toBe('paypal');
    });
  });

  describe('PaymentEngine: Idempotency & Order State Machine', () => {
    let engine: PaymentEngine;

    beforeEach(() => {
      engine = new PaymentEngine();
    });

    it('creates order, updates status on webhook, and prevents duplicate processing', async () => {
      const orderReq = {
        orderId: 'ord_flow_001',
        userId: '44444444-4444-4444-4444-444444444444',
        amount: 350.00,
        currency: 'INR' as const,
        customerEmail: 'scholar@iit.ac.in',
        customerName: 'Prof. Roy',
        description: 'Book purchase',
        redirectUrl: 'https://waims.org/success'
      };

      await engine.createCheckout(orderReq);
      const initialOrder = engine.getOrder('ord_flow_001');
      expect(initialOrder?.status).toBe('pending');

      const webhookPayload = JSON.stringify({
        event_id: 'evt_unique_101',
        event: 'order.paid',
        order_id: 'ord_flow_001',
        amount: 350.00,
        payment_id: 'pay_tx_555'
      });

      const signature = crypto.createHmac('sha256', secretKey).update(webhookPayload).digest('hex'); // nosemgrep: javascript.lang.security.audit.hardcoded-hmac-key.hardcoded-hmac-key -- test-only key

      // First webhook delivery
      const res1 = await engine.handleWebhook('gokwik', webhookPayload, signature, secretKey);
      expect(res1.success).toBe(true);
      expect(res1.duplicate).toBeUndefined();

      const updatedOrder = engine.getOrder('ord_flow_001');
      expect(updatedOrder?.status).toBe('paid');
      expect(updatedOrder?.transactionId).toBe('pay_tx_555');

      // Second webhook delivery (replayed duplicate)
      const res2 = await engine.handleWebhook('gokwik', webhookPayload, signature, secretKey);
      expect(res2.success).toBe(true);
      expect(res2.duplicate).toBe(true);
    });

    it('reconciles and expires stalled pending orders', async () => {
      await engine.createCheckout({
        orderId: 'ord_stalled_001',
        userId: '55555555-5555-5555-5555-555555555555',
        amount: 100,
        currency: 'INR',
        customerEmail: 'test@waims.org',
        customerName: 'Test',
        description: 'Test',
        redirectUrl: 'https://waims.org'
      });

      // Artificially age the order by 40 minutes
      const order = engine.getOrder('ord_stalled_001')!;
      order.createdAt = new Date(Date.now() - 40 * 60 * 1000);

      const recon = engine.reconcileStalledOrders(30);
      expect(recon.checked).toBe(1);
      expect(recon.expired).toBe(1);

      const expiredOrder = engine.getOrder('ord_stalled_001');
      expect(expiredOrder?.status).toBe('expired');
    });
  });
});
