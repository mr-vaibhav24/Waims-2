import { NextRequest, NextResponse } from 'next/server';
import { can, checkRateLimit } from '@waims/types';
import { defaultAuthorEarningsStore } from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'studio-earnings' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const isStaff = auth.user.role === 'admin' || auth.user.role === 'super_admin';
  if (!isStaff && !can(auth.user, 'commerce.sales.own.view')) {
    return NextResponse.json(
      { error: 'Forbidden: Author role required to view earnings' },
      { status: 403 }
    );
  }

  // Strictly scoped to the signed-in user's own authorId (never trusts query params)
  const earnings = defaultAuthorEarningsStore.getEarningsForAuthor(auth.user.id);
  return NextResponse.json({ earnings });
}
