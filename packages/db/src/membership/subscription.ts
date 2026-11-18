import { randomUUID } from 'node:crypto';
import type {
  MembershipSubscription,
  MembershipInvoice,
  UserContext,
} from '@waims/types';
import { getMembershipPlan } from './plans';
import { logAuditEvent } from '../audit';

export const GRACE_PERIOD_DAYS = 7;

export class MembershipSubscriptionService {
  private subscriptions = new Map<string, MembershipSubscription>();

  public createSubscription(params: {
    userId: string;
    planId: string;
    currency: 'INR' | 'USD';
    paymentProvider: 'razorpay' | 'paypal' | 'stripe' | 'manual';
    externalSubscriptionId?: string;
    actor?: UserContext;
  }): MembershipSubscription {
    const plan = getMembershipPlan(params.planId);
    if (!plan) {
      throw new Error(`Membership plan not found: ${params.planId}`);
    }

    const now = new Date();
    const periodEnd = new Date(now);
    if (plan.interval === 'yearly') {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }

    const price = params.currency === 'INR' ? plan.priceInr : plan.priceUsd;
    const initialInvoice: MembershipInvoice = {
      invoiceId: `INV-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      amount: price,
      currency: params.currency,
      status: 'paid',
      date: now.toISOString(),
      downloadUrl: `/api/membership/invoices/INV-${Date.now()}`,
    };

    const sub: MembershipSubscription = {
      id: randomUUID(),
      userId: params.userId,
      planId: plan.id,
      status: 'active',
      currency: params.currency,
      currentPeriodStart: now.toISOString(),
      currentPeriodEnd: periodEnd.toISOString(),
      cancelAtPeriodEnd: false,
      paymentProvider: params.paymentProvider,
      externalSubscriptionId: params.externalSubscriptionId,
      failedPaymentAttempts: 0,
      invoices: [initialInvoice],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    this.subscriptions.set(sub.id, sub);

    void logAuditEvent({
      userId: params.actor?.id || params.userId,
      action: 'membership_created',
      resourceType: 'membership_subscription',
      resourceId: sub.id,
      details: {
        planId: plan.id,
        currency: params.currency,
        amount: price,
        paymentProvider: params.paymentProvider,
      },
    });

    return sub;
  }

  public getSubscription(id: string): MembershipSubscription | undefined {
    return this.subscriptions.get(id);
  }

  public getUserSubscriptions(userId: string): MembershipSubscription[] {
    return Array.from(this.subscriptions.values()).filter((s) => s.userId === userId);
  }

  /**
   * Retrieves the active or valid grace period subscription for a user.
   */
  public getUserActiveSubscription(userId: string): MembershipSubscription | null {
    const userSubs = this.getUserSubscriptions(userId);
    const now = new Date();

    for (const sub of userSubs) {
      if (sub.status === 'active') {
        const end = new Date(sub.currentPeriodEnd);
        if (now <= end) {
          return sub;
        }
      }

      if (sub.status === 'past_due' && sub.gracePeriodEnd) {
        const graceEnd = new Date(sub.gracePeriodEnd);
        if (now <= graceEnd) {
          return sub; // Permitted during grace period
        }
      }
    }

    return null;
  }

  /**
   * Evaluates if a given subscription grants active access (including grace period).
   */
  public isAccessPermitted(sub: MembershipSubscription): {
    permitted: boolean;
    reason: 'active' | 'grace_period' | 'expired' | 'cancelled';
  } {
    const now = new Date();

    if (sub.status === 'active') {
      const end = new Date(sub.currentPeriodEnd);
      if (now <= end) {
        return { permitted: true, reason: 'active' };
      }
    }

    if (sub.status === 'past_due' && sub.gracePeriodEnd) {
      const graceEnd = new Date(sub.gracePeriodEnd);
      if (now <= graceEnd) {
        return { permitted: true, reason: 'grace_period' };
      }
      return { permitted: false, reason: 'expired' };
    }

    if (sub.status === 'cancelled') {
      const end = new Date(sub.currentPeriodEnd);
      if (now <= end) {
        return { permitted: true, reason: 'active' };
      }
      return { permitted: false, reason: 'cancelled' };
    }

    return { permitted: false, reason: 'expired' };
  }

  /**
   * Webhook handler / renewal runner: handles successful recurring charge.
   */
  public processRenewalSuccess(
    subscriptionId: string,
    paymentReference: string
  ): MembershipSubscription {
    const sub = this.subscriptions.get(subscriptionId);
    if (!sub) throw new Error(`Subscription ${subscriptionId} not found`);

    const plan = getMembershipPlan(sub.planId);
    const now = new Date();
    const periodStart = new Date(sub.currentPeriodEnd);
    const periodEnd = new Date(periodStart);

    if (plan?.interval === 'yearly') {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }

    const price = sub.currency === 'INR' ? plan?.priceInr || 299 : plan?.priceUsd || 4.99;
    const renewalInvoice: MembershipInvoice = {
      invoiceId: `INV-${Date.now()}-${paymentReference.slice(-4)}`,
      amount: price,
      currency: sub.currency,
      status: 'paid',
      date: now.toISOString(),
      downloadUrl: `/api/membership/invoices/INV-${Date.now()}`,
    };

    sub.status = 'active';
    sub.currentPeriodStart = periodStart.toISOString();
    sub.currentPeriodEnd = periodEnd.toISOString();
    sub.gracePeriodEnd = undefined;
    sub.failedPaymentAttempts = 0;
    sub.invoices.push(renewalInvoice);
    sub.updatedAt = now.toISOString();

    void logAuditEvent({
      userId: sub.userId,
      action: 'membership_renewed',
      resourceType: 'membership_subscription',
      resourceId: sub.id,
      details: {
        paymentReference,
        periodEnd: sub.currentPeriodEnd,
      },
    });

    return sub;
  }

  /**
   * Handles failed recurring charge, triggering grace period or locking account.
   */
  public processRenewalFailure(
    subscriptionId: string,
    failureReason: string
  ): MembershipSubscription {
    const sub = this.subscriptions.get(subscriptionId);
    if (!sub) throw new Error(`Subscription ${subscriptionId} not found`);

    const now = new Date();
    sub.failedPaymentAttempts += 1;

    // Record failed attempt in invoices
    sub.invoices.push({
      invoiceId: `INV-FAIL-${Date.now()}`,
      amount: 0,
      currency: sub.currency,
      status: 'failed',
      date: now.toISOString(),
    });

    if (sub.failedPaymentAttempts >= 3) {
      // 3 strikes: immediate lock
      sub.status = 'expired';
      sub.gracePeriodEnd = undefined;
    } else {
      // Set to past_due and grant 7 days grace period from current date
      sub.status = 'past_due';
      if (!sub.gracePeriodEnd) {
        const grace = new Date(now);
        grace.setDate(grace.getDate() + GRACE_PERIOD_DAYS);
        sub.gracePeriodEnd = grace.toISOString();
      }
    }

    sub.updatedAt = now.toISOString();

    void logAuditEvent({
      userId: sub.userId,
      action: sub.status === 'expired' ? 'membership_locked' : 'membership_renewal_failed',
      resourceType: 'membership_subscription',
      resourceId: sub.id,
      details: {
        failureReason,
        failedPaymentAttempts: sub.failedPaymentAttempts,
        status: sub.status,
        gracePeriodEnd: sub.gracePeriodEnd,
      },
    });

    return sub;
  }

  /**
   * Cancels a membership subscription.
   */
  public cancelSubscription(
    subscriptionId: string,
    immediate: boolean = false,
    actor?: UserContext
  ): MembershipSubscription {
    const sub = this.subscriptions.get(subscriptionId);
    if (!sub) throw new Error(`Subscription ${subscriptionId} not found`);

    const now = new Date();
    if (immediate) {
      sub.status = 'cancelled';
      sub.cancelAtPeriodEnd = true;
    } else {
      sub.cancelAtPeriodEnd = true;
    }
    sub.updatedAt = now.toISOString();

    void logAuditEvent({
      userId: actor?.id || sub.userId,
      action: 'membership_cancelled',
      resourceType: 'membership_subscription',
      resourceId: sub.id,
      details: {
        immediate,
        effectiveUntil: sub.currentPeriodEnd,
      },
    });

    return sub;
  }

  /**
   * Resets all store data (useful for test isolation).
   */
  public reset(): void {
    this.subscriptions.clear();
  }
}

export const defaultMembershipService = new MembershipSubscriptionService();

