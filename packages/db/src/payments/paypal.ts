import crypto from 'node:crypto';
import {
  PaymentAdapter,
  PaymentProvider,
  CheckoutSessionRequest,
  CheckoutSessionResponse,
  WebhookEvent,
  PaymentCurrency
} from '@waims/types';

export class PayPalPaymentAdapter implements PaymentAdapter {
  public readonly provider: PaymentProvider = 'paypal';

  async createCheckoutSession(req: CheckoutSessionRequest): Promise<CheckoutSessionResponse> {
    const sessionId = `paypal_ord_${crypto.randomBytes(10).toString('hex')}`;
    const checkoutUrl = `https://www.sandbox.paypal.com/checkoutnow?token=${sessionId}`;

    return {
      sessionId,
      orderId: req.orderId,
      provider: 'paypal',
      checkoutUrl,
      rawProviderPayload: {
        intent: 'CAPTURE',
        purchase_units: [
          {
            reference_id: req.orderId,
            description: req.description,
            amount: {
              currency_code: req.currency,
              value: req.amount.toFixed(2)
            }
          }
        ]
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
    const eventType = data.event_type || 'PAYMENT.CAPTURE.COMPLETED';
    const isCompleted = eventType === 'PAYMENT.CAPTURE.COMPLETED';
    const resource = data.resource || {};
    const amountVal = resource.amount?.value ? parseFloat(resource.amount.value) : 0;
    const currency = (resource.amount?.currency_code || 'USD') as PaymentCurrency;

    return {
      eventId: data.id || `pp_evt_${crypto.randomBytes(8).toString('hex')}`,
      provider: 'paypal',
      eventType,
      orderId: resource.custom_id || resource.invoice_id || data.order_id || 'unknown-order',
      status: isCompleted ? 'paid' : 'failed',
      amount: amountVal,
      currency,
      transactionId: resource.id || `pp_tx_${Date.now()}`
    };
  }

  async processRefund(_orderId: string, _amount: number, _reason?: string): Promise<{ success: boolean; refundId: string }> {
    const refundId = `pp_ref_${crypto.randomBytes(8).toString('hex')}`;
    return {
      success: true,
      refundId
    };
  }
}
