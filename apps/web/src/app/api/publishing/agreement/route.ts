import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@waims/types';
import { defaultPublishingAgreementStore } from '@waims/db';

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 120, windowMs: 60_000, bucket: 'publishing-agreement-get' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  return NextResponse.json({
    agreement: defaultPublishingAgreementStore.getActiveAgreement(),
  });
}
