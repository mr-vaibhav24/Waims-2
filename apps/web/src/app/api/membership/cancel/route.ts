import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { defaultMembershipService } from '@waims/db';
import { checkRateLimit } from '@waims/types';
import { getSessionUser } from '@/lib/auth-helper';

const CancelBodySchema = z.object({
  subscriptionId: z.string(),
  immediate: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 10, windowMs: 60_000, bucket: 'membership-cancel' });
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
    const { subscriptionId, immediate } = CancelBodySchema.parse(body);

    const sub = defaultMembershipService.getSubscription(subscriptionId);
    const isStaff = user.role === 'admin' || user.role === 'super_admin';
    if (!sub || (!isStaff && sub.userId !== user.id)) {
      return NextResponse.json({ error: 'Subscription not found' }, { status: 404 });
    }

    const updated = defaultMembershipService.cancelSubscription(subscriptionId, immediate);

    return NextResponse.json({
      success: true,
      subscription: updated,
      message: immediate
        ? 'Subscription cancelled immediately'
        : 'Subscription set to cancel at end of current billing period',
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to cancel subscription' },
      { status: 400 }
    );
  }
}
