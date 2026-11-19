import { NextRequest, NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { can } from '@waims/types';
import { requireUser } from '../../../../lib/api-auth';

export async function GET(request: NextRequest) {
  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  // Moderation requires staff or super_admin
  if (!can(auth.user, 'editorial.assign') && auth.user.role !== 'admin' && auth.user.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const pending = defaultScreenApisStore.listPendingReviews();
  return NextResponse.json({
    reviews: pending,
    totalCount: pending.length,
  });
}
