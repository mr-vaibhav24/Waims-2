import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@waims/types';
import { defaultAcceptanceCertificateStore } from '@waims/db';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ regNo: string }> }
) {
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'acceptance-cert-verify' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many verification requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const { regNo } = await context.params;
  const verification = defaultAcceptanceCertificateStore.verifyPublic(regNo);
  if (!verification) {
    return NextResponse.json({ error: 'Acceptance certificate not found' }, { status: 404 });
  }
  return NextResponse.json({ verification });
}
