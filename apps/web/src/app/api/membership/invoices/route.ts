import { NextRequest, NextResponse } from 'next/server';
import { defaultMembershipService } from '@waims/db';
import { checkRateLimit } from '@waims/types';
import { getSessionUser } from '@/lib/auth-helper';

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'membership-invoices' });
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

  const userSubs = defaultMembershipService.getUserSubscriptions(user.id);
  const invoices = userSubs.flatMap((sub) =>
    sub.invoices.map((inv) => ({
      ...inv,
      subscriptionId: sub.id,
      planId: sub.planId,
    }))
  );

  return NextResponse.json({
    success: true,
    invoices,
  });
}
