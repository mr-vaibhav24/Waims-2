import { NextRequest, NextResponse } from 'next/server';
import { defaultNominationsEngine } from '@waims/db';
import { checkRateLimit, toSafeErrorResponse } from '@waims/types';

/**
 * GET /api/nominations/transparency?eventId=...
 * Public transparency data: published criteria, named jury, nominee & winner counts (zero private fields).
 */
export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 120, windowMs: 60_000, bucket: 'nominations-transparency' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const eventId = searchParams.get('eventId') || undefined;
    const categories = defaultNominationsEngine.getPublicTransparency(eventId);
    return NextResponse.json(
      { success: true, paymentRequired: false, categories },
      { status: 200, headers: { 'Cache-Control': 'public, max-age=60' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}
