import {
  PaymentAdapter,
  PaymentProvider,
  PaymentCurrency,
  PaymentStatus,
  CheckoutSessionRequest,
  CheckoutSessionResponse,
  WebhookEvent
} from '@waims/types';
import { GoKwikPaymentAdapter } from './gokwik';
import { PayPalPaymentAdapter } from './paypal';
import { RazorpayPaymentAdapter } from './razorpay';

export * from './gokwik';
export * from './paypal';
export * from './razorpay';

export function getPaymentAdapter(provider: PaymentProvider): PaymentAdapter {
  switch (provider) {
    case 'gokwik':
      return new GoKwikPaymentAdapter();
    case 'paypal':
      return new PayPalPaymentAdapter();
    case 'razorpay':
      return new RazorpayPaymentAdapter();
    default:
      return new GoKwikPaymentAdapter();
  }
}

/**
 * Intelligent Gateway Router based on currency and transaction type
 */
export function routePaymentGateway(
  currency: PaymentCurrency,
  isSubscription = false
): PaymentProvider {
  if (currency === 'INR') {
    // If recurring subscription, use Razorpay; otherwise fast 1-click GoKwik
    return isSubscription ? 'razorpay' : 'gokwik';
  }
  // All international currencies (USD, EUR, GBP) route to PayPal
  return 'paypal';
}

export interface StoredOrder {
  orderId: string;
  userId: string;
  amount: number;
  currency: PaymentCurrency;
  status: PaymentStatus;
  provider: PaymentProvider;
  transactionId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export class PaymentEngine {
  private orders: Map<string, StoredOrder> = new Map();
  private processedEvents: Set<string> = new Set();

  public async createCheckout(
    req: CheckoutSessionRequest,
    isSubscription = false
  ): Promise<CheckoutSessionResponse> {
    const provider = req.provider || routePaymentGateway(req.currency, isSubscription);
    const adapter = getPaymentAdapter(provider);

    const session = await adapter.createCheckoutSession({
      ...req,
      provider
    });

    // Record order in pending state
    this.orders.set(req.orderId, {
      orderId: req.orderId,
      userId: req.userId,
      amount: req.amount,
      currency: req.currency,
      status: 'pending',
      provider,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    return session;
  }

  public async handleWebhook(
    provider: PaymentProvider,
    rawBody: string,
    signature: string,
    secret: string
  ): Promise<{ success: boolean; event?: WebhookEvent; duplicate?: boolean; error?: string }> {
    const adapter = getPaymentAdapter(provider);

    // 1. Signature Verification (OWASP A08 Webhook Integrity)
    if (!adapter.verifyWebhookSignature(rawBody, signature, secret)) {
      return { success: false, error: 'Invalid webhook signature' };
    }

    // 2. Parse Webhook Event
    const event = adapter.parseWebhook(rawBody);

    // 3. Idempotency Check (Prevent duplicate credit / replay attack)
    if (this.processedEvents.has(event.eventId)) {
      return { success: true, duplicate: true, event };
    }

    this.processedEvents.add(event.eventId);

    // 4. Update Order State Machine (Fail-closed)
    const order = this.orders.get(event.orderId);
    if (order) {
      // Transition state machine
      if (order.status !== 'paid') {
        order.status = event.status;
        order.transactionId = event.transactionId;
        order.updatedAt = new Date();
        this.orders.set(event.orderId, order);
      }
    }

    return { success: true, event };
  }

  /** All orders, newest first (panel list). */
  public listOrders(): StoredOrder[] {
    return [...this.orders.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  public seedOrder(order: StoredOrder): void {
    this.orders.set(order.orderId, order);
  }

  public getOrder(orderId: string): StoredOrder | undefined {
    return this.orders.get(orderId);
  }

  public async processRefund(
    orderId: string,
    amount: number,
    reason?: string
  ): Promise<{ success: boolean; refundId: string }> {
    const order = this.orders.get(orderId);
    if (!order) {
      throw new Error(`Order ${orderId} not found`);
    }

    const adapter = getPaymentAdapter(order.provider);
    const result = await adapter.processRefund(orderId, amount, reason);

    if (result.success) {
      order.status = 'refunded';
      order.updatedAt = new Date();
      this.orders.set(orderId, order);
    }

    return result;
  }

  public reconcileStalledOrders(maxAgeMinutes = 30): { checked: number; expired: number } {
    const now = Date.now();
    const thresholdMs = maxAgeMinutes * 60 * 1000;
    let checked = 0;
    let expired = 0;

    for (const [orderId, order] of this.orders.entries()) {
      if (order.status === 'pending') {
        checked++;
        if (now - order.createdAt.getTime() > thresholdMs) {
          order.status = 'expired';
          order.updatedAt = new Date();
          this.orders.set(orderId, order);
          expired++;
        }
      }
    }

    return { checked, expired };
  }
}

const g_defaultPaymentEngine = globalThis as unknown as { __defaultPaymentEngine?: PaymentEngine };
export const defaultPaymentEngine: PaymentEngine = (g_defaultPaymentEngine.__defaultPaymentEngine ??= new PaymentEngine());
