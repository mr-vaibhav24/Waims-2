import type { Coupon } from '@waims/types';
import { defaultPaymentEngine } from '../payments';

export const DEFAULT_COUPONS: Coupon[] = [
  {
    code: 'WELCOME20',
    description: '20% Welcome discount for new academic authors',
    discountType: 'percentage',
    discountValue: 20,
    minPurchaseInr: 1000,
    maxDiscountInr: 1500,
    validFrom: '2026-01-01T00:00:00Z',
    validUntil: '2028-12-31T23:59:59Z',
    usageLimit: 1000,
    timesUsed: 12,
    isActive: true,
  },
  {
    code: 'SCHOLAR500',
    description: 'Flat ₹500 discount for Student Scholars',
    discountType: 'fixed',
    discountValue: 500,
    minPurchaseInr: 999,
    validFrom: '2026-01-01T00:00:00Z',
    validUntil: '2028-12-31T23:59:59Z',
    usageLimit: 500,
    timesUsed: 45,
    allowedPlanIds: ['student_author', 'individual_author'],
    isActive: true,
  },
  {
    code: 'INSTITUTE10',
    description: '10% discount on yearly Institutional Subscriptions',
    discountType: 'percentage',
    discountValue: 10,
    minPurchaseInr: 40000,
    maxDiscountInr: 15000,
    validFrom: '2026-01-01T00:00:00Z',
    validUntil: '2028-12-31T23:59:59Z',
    allowedPlanIds: ['academic_institution', 'enterprise_publisher'],
    timesUsed: 3,
    isActive: true,
  },
];

export interface ValidateCouponResult {
  valid: boolean;
  coupon?: Coupon;
  discountAmount: number;
  reason?: string;
}

export class CouponEngine {
  private static store: Map<string, Coupon> = new Map(
    DEFAULT_COUPONS.map((c) => [c.code.toUpperCase(), { ...c }])
  );

  public static reset(): void {
    this.store.clear();
    for (const c of DEFAULT_COUPONS) {
      this.store.set(c.code.toUpperCase(), { ...c });
    }
  }

  /**
   * Adds or updates a promo coupon.
   */
  public static registerCoupon(coupon: Coupon): void {
    this.store.set(coupon.code.toUpperCase(), { ...coupon });
  }

  /**
   * Validates and calculates discount for an amount and optional plan.
   */
  public static validateCoupon(
    code: string,
    purchaseAmountInr: number,
    planId?: string
  ): ValidateCouponResult {
    if (!code || typeof code !== 'string') {
      return { valid: false, discountAmount: 0, reason: 'Invalid coupon code format' };
    }

    const clean = code.trim().toUpperCase();
    const coupon = this.store.get(clean);

    if (!coupon || !coupon.isActive) {
      return { valid: false, discountAmount: 0, reason: 'Coupon code not found or expired' };
    }

    const now = new Date().toISOString();
    if (now < coupon.validFrom || now > coupon.validUntil) {
      return { valid: false, discountAmount: 0, reason: 'Coupon has expired' };
    }

    if (coupon.usageLimit && coupon.timesUsed >= coupon.usageLimit) {
      return { valid: false, discountAmount: 0, reason: 'Coupon usage limit has been reached' };
    }

    if (purchaseAmountInr < coupon.minPurchaseInr) {
      return {
        valid: false,
        discountAmount: 0,
        reason: `Minimum purchase of ₹${coupon.minPurchaseInr} required for this coupon`,
      };
    }

    if (coupon.allowedPlanIds && planId && !coupon.allowedPlanIds.includes(planId)) {
      return {
        valid: false,
        discountAmount: 0,
        reason: 'Coupon is not applicable to the selected plan',
      };
    }

    let discount = 0;
    if (coupon.discountType === 'percentage') {
      discount = (purchaseAmountInr * coupon.discountValue) / 100;
      if (coupon.maxDiscountInr && discount > coupon.maxDiscountInr) {
        discount = coupon.maxDiscountInr;
      }
    } else {
      discount = coupon.discountValue;
    }

    // Discount cannot exceed the purchase amount
    discount = Math.min(discount, purchaseAmountInr);
    discount = Math.round(discount * 100) / 100;

    return {
      valid: true,
      coupon,
      discountAmount: discount,
    };
  }

  /**
   * Increments usage count of an applied coupon.
   */
  public static markCouponUsed(code: string): void {
    const clean = code.trim().toUpperCase();
    const coupon = this.store.get(clean);
    if (coupon) {
      coupon.timesUsed += 1;
    }
  }

  /**
   * Processes a refund via the payment engine for an order.
   */
  public static async processRefund(
    orderId: string,
    amount: number,
    reason: string
  ): Promise<{ success: boolean; refundId?: string; error?: string }> {
    try {
      const order = defaultPaymentEngine.getOrder(orderId);
      if (!order) {
        return { success: false, error: 'Order not found' };
      }

      if (order.status !== 'paid') {
        return { success: false, error: `Cannot refund order in '${order.status}' status` };
      }

      const res = await defaultPaymentEngine.processRefund(orderId, amount, reason);
      return {
        success: res.success,
        refundId: res.refundId,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown refund error';
      return { success: false, error: message };
    }
  }
}
