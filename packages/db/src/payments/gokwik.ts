import crypto from 'node:crypto';
import {
  PaymentAdapter,
  PaymentProvider,
  CheckoutSessionRequest,
  CheckoutSessionResponse,
  WebhookEvent
} from '@waims/types';

export class GoKwikPaymentAdapter implements PaymentAdapter {
  public readonly provider: PaymentProvider = 'gokwik';

  async createCheckoutSession(req: CheckoutSessionRequest): Promise<CheckoutSessionResponse> {
    const sessionId = `gk_sess_${crypto.randomBytes(12).toString('hex')}`;
    const checkoutUrl = `https://checkout.gokwik.co/v1/checkout?request_id=${sessionId}&order_id=${req.orderId}`;

    return {
      sessionId,
      orderId: req.orderId,
      provider: 'gokwik',
      checkoutUrl,
      rawProviderPayload: {
        merchant_id: 'WAIMS_INDIA',
        order_id: req.orderId,
        order_amount: req.amount,
        currency: 'INR',
        customer_phone: req.customerPhone || '9876543210',
        customer_email: req.customerEmail
      }
    };
  }

  verifyWebhookSignature(rawBody: string, signature: string, secret: string): boolean {
    if (!signature || !secret) return false;
    try {
      const hmac = crypto.createHmac('sha256', secret);
      const computed = hmac.update(rawBody).digest('hex');
      return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(computed));
    } catch {
      return false;
    }
  }

  parseWebhook(rawBody: string): WebhookEvent {
    const data = JSON.parse(rawBody);
    const isPaid = data.event === 'order.paid' || data.status === 'SUCCESS';

    return {
      eventId: data.event_id || `gk_evt_${crypto.randomBytes(8).toString('hex')}`,
      provider: 'gokwik',
      eventType: data.event || 'order.paid',
      orderId: data.order_id || data.merchant_order_id,
      status: isPaid ? 'paid' : 'failed',
      amount: Number(data.amount || data.order_amount || 0),
      currency: 'INR',
      transactionId: data.payment_id || data.gokwik_transaction_id || `gk_tx_${Date.now()}`
    };
  }

  async processRefund(_orderId: string, _amount: number, _reason?: string): Promise<{ success: boolean; refundId: string }> {
    const refundId = `gk_ref_${crypto.randomBytes(8).toString('hex')}`;
    return {
      success: true,
      refundId
    };
  }
}
