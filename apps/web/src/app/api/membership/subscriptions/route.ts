import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { defaultMembershipService } from '@waims/db';
import { checkRateLimit } from '@waims/types';
import { getSessionUser } from '@/lib/auth-helper';

const CreateSubscriptionBodySchema = z.object({
  planId: z.string(),
  currency: z.enum(['INR', 'USD']).default('INR'),
  paymentProvider: z.enum(['razorpay', 'paypal', 'stripe', 'manual']).default('razorpay'),
  externalSubscriptionId: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'membership-sub-get' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const user = getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const activeSub = defaultMembershipService.getUserActiveSubscription(user.id);
  const allSubs = defaultMembershipService.getUserSubscriptions(user.id);

  return NextResponse.json({
    success: true,
    hasActiveMembership: !!activeSub,
    activeSubscription: activeSub,
    subscriptions: allSubs,
  });
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'membership-sub-post' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const user = getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = CreateSubscriptionBodySchema.parse(body);

    const subscription = defaultMembershipService.createSubscription({
      userId: user.id,
      planId: parsed.planId,
      currency: parsed.currency,
      paymentProvider: parsed.paymentProvider,
      externalSubscriptionId: parsed.externalSubscriptionId,
      actor: user,
    });

    return NextResponse.json({
      success: true,
      subscription,
      message: 'Membership activated successfully',
    }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Failed to create membership subscription' },
      { status: 400 }
    );
  }
}
