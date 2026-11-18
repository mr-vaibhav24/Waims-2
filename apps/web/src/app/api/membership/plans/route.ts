import { NextRequest, NextResponse } from 'next/server';
import { READER_MEMBERSHIP_PLANS } from '@waims/db';
import { checkRateLimit } from '@waims/types';

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 120, windowMs: 60_000, bucket: 'membership-plans' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  return NextResponse.json({
    success: true,
    plans: READER_MEMBERSHIP_PLANS,
  });
}

