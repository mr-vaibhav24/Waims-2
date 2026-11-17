import { randomUUID } from 'node:crypto';
import type { Subscription } from '@waims/types';
import { getPricingPlan } from './plans';

export class SubscriptionEngine {
  private static store: Map<string, Subscription> = new Map();

  /**
   * Clears internal state (useful for tests).
   */
  public static reset(): void {
    this.store.clear();
  }

  /**
   * Creates a new subscription for a user or institution.
   */
  public static createSubscription(params: {
    userId: string;
    planId: string;
    institutionId?: string;
    periodMonths?: number;
  }): Subscription {
    const plan = getPricingPlan(params.planId);
    if (!plan) {
      throw new Error(`Plan not found: ${params.planId}`);
    }

    const now = new Date();
    const periodMonths = params.periodMonths ?? (plan.interval === 'yearly' ? 12 : 1);
    const end = new Date(now);
    end.setMonth(end.getMonth() + periodMonths);

    const subscription: Subscription = {
      id: randomUUID(),
      userId: params.userId,
      institutionId: params.institutionId,
      planId: plan.id,
      status: 'active',
      currentPeriodStart: now.toISOString(),
      currentPeriodEnd: end.toISOString(),
      autoRenew: plan.interval !== 'one_time',
      quotas: {
        bookProjectsLimit: plan.quotas.bookProjects,
        bookProjectsUsed: 0,
        aiChecksLimit: plan.quotas.aiChecks,
        aiChecksUsed: 0,
      },
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    this.store.set(subscription.id, subscription);
    return subscription;
  }

  /**
   * Retrieves an active subscription by ID.
   */
  public static getSubscription(id: string): Subscription | undefined {
    return this.store.get(id);
  }

  /**
   * Retrieves active subscriptions for a given user.
   */
  public static getSubscriptionsForUser(userId: string): Subscription[] {
    return Array.from(this.store.values()).filter((s) => s.userId === userId);
  }

  /**
   * Verifies if creating a new book project is permitted under active quotas.
   */
  public static canCreateProject(subscriptionId: string): { allowed: boolean; reason?: string } {
    const sub = this.store.get(subscriptionId);
    if (!sub) return { allowed: false, reason: 'Subscription not found' };
    if (sub.status !== 'active') return { allowed: false, reason: `Subscription is ${sub.status}` };

    if (sub.quotas.bookProjectsLimit === -1) {
      return { allowed: true }; // Unlimited
    }

    if (sub.quotas.bookProjectsUsed >= sub.quotas.bookProjectsLimit) {
      return {
        allowed: false,
        reason: `Book project quota exceeded (${sub.quotas.bookProjectsUsed}/${sub.quotas.bookProjectsLimit}). Please upgrade your plan.`,
      };
    }

    return { allowed: true };
  }

  /**
   * Consumes one book project from quota.
   */
  public static recordProjectCreation(subscriptionId: string): Subscription {
    const check = this.canCreateProject(subscriptionId);
    if (!check.allowed) {
      throw new Error(check.reason || 'Quota exceeded');
    }

    const sub = this.store.get(subscriptionId)!;
    sub.quotas.bookProjectsUsed += 1;
    sub.updatedAt = new Date().toISOString();
    return sub;
  }

  /**
   * Verifies if running an AI check (formatting / plagiarism / grammar) is permitted.
   */
  public static canPerformAiCheck(subscriptionId: string): { allowed: boolean; reason?: string } {
    const sub = this.store.get(subscriptionId);
    if (!sub) return { allowed: false, reason: 'Subscription not found' };
    if (sub.status !== 'active') return { allowed: false, reason: `Subscription is ${sub.status}` };

    if (sub.quotas.aiChecksLimit === -1) {
      return { allowed: true }; // Unlimited
    }

    if (sub.quotas.aiChecksUsed >= sub.quotas.aiChecksLimit) {
      return {
        allowed: false,
        reason: `AI audit quota exceeded (${sub.quotas.aiChecksUsed}/${sub.quotas.aiChecksLimit}).`,
      };
    }

    return { allowed: true };
  }

  /**
   * Consumes one AI check from quota.
   */
  public static recordAiCheck(subscriptionId: string): Subscription {
    const check = this.canPerformAiCheck(subscriptionId);
    if (!check.allowed) {
      throw new Error(check.reason || 'AI Check quota exceeded');
    }

    const sub = this.store.get(subscriptionId)!;
    sub.quotas.aiChecksUsed += 1;
    sub.updatedAt = new Date().toISOString();
    return sub;
  }

  /**
   * Renews subscription into next period, resetting usage quotas.
   */
  public static renewSubscription(subscriptionId: string): Subscription {
    const sub = this.store.get(subscriptionId);
    if (!sub) throw new Error('Subscription not found');

    const plan = getPricingPlan(sub.planId);
    const now = new Date();
    const periodMonths = plan?.interval === 'yearly' ? 12 : 1;
    const end = new Date(now);
    end.setMonth(end.getMonth() + periodMonths);

    sub.currentPeriodStart = now.toISOString();
    sub.currentPeriodEnd = end.toISOString();
    sub.status = 'active';
    sub.quotas.aiChecksUsed = 0; // AI quota resets monthly/yearly
    // For book projects, institutional yearly plans grant a fresh quota batch
    if (plan?.interval === 'yearly') {
      sub.quotas.bookProjectsUsed = 0;
    }
    sub.updatedAt = now.toISOString();
    return sub;
  }

  /**
   * Cancels a subscription at end of billing period.
   */
  public static cancelSubscription(subscriptionId: string): Subscription {
    const sub = this.store.get(subscriptionId);
    if (!sub) throw new Error('Subscription not found');

    sub.status = 'cancelled';
    sub.autoRenew = false;
    sub.updatedAt = new Date().toISOString();
    return sub;
  }
}
