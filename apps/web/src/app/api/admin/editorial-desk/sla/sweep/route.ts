import { NextRequest, NextResponse } from 'next/server';
import { can, checkRateLimit } from '@waims/types';
import { defaultEditorialDeskEngine } from '@waims/db';
import { requireUser } from '../../../../../../lib/api-auth';

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 10, windowMs: 60_000, bucket: 'editorial-sla-sweep' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'editorial.assign')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const summary = await defaultEditorialDeskEngine.runSlaSweep(new Date(), auth.user.id);
  return NextResponse.json({ summary });
}
