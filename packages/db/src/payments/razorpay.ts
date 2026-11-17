import crypto from 'node:crypto';
import {
  PaymentAdapter,
  PaymentProvider,
  CheckoutSessionRequest,
  CheckoutSessionResponse,
  WebhookEvent
} from '@waims/types';

export class RazorpayPaymentAdapter implements PaymentAdapter {
  public readonly provider: PaymentProvider = 'razorpay';

  async createCheckoutSession(req: CheckoutSessionRequest): Promise<CheckoutSessionResponse> {
    const orderId = `order_${crypto.randomBytes(8).toString('hex')}`;
    const checkoutUrl = `https://api.razorpay.com/v1/checkout/embedded?order_id=${orderId}`;

    return {
      sessionId: orderId,
      orderId: req.orderId,
      provider: 'razorpay',
      checkoutUrl,
      rawProviderPayload: {
        id: orderId,
        amount: Math.round(req.amount * 100), // paise
        currency: req.currency,
        receipt: req.orderId,
        notes: {
          customer_email: req.customerEmail
        }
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
    const event = data.event || 'payment.captured';
    const isPaid = event === 'payment.captured' || event === 'order.paid';
    const payment = data.payload?.payment?.entity || {};

    return {
      eventId: data.event_id || `rzp_evt_${crypto.randomBytes(8).toString('hex')}`,
      provider: 'razorpay',
      eventType: event,
      orderId: payment.notes?.order_id || payment.order_id || data.order_id || 'unknown',
      status: isPaid ? 'paid' : 'failed',
      amount: payment.amount ? payment.amount / 100 : 0,
      currency: (payment.currency || 'INR') as any,
      transactionId: payment.id || `pay_${Date.now()}`
    };
  }

  async processRefund(_orderId: string, _amount: number, _reason?: string): Promise<{ success: boolean; refundId: string }> {
    const refundId = `rfnd_${crypto.randomBytes(8).toString('hex')}`;
    return {
      success: true,
      refundId
    };
  }
}
