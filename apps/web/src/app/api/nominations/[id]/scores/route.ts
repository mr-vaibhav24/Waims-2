import { NextRequest, NextResponse } from 'next/server';
import { defaultNominationsEngine } from '@waims/db';
import {
  SubmitJuryScoreRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 30, windowMs: 60_000, bucket: 'nominations-scores' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = SubmitJuryScoreRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid jury score payload', details: parsed.error.issues },
        { status: 400, headers: NO_STORE }
      );
    }

    const nomination = defaultNominationsEngine.submitJuryScore(auth.user, id, parsed.data, {
      ipAddress: clientIp(request)
    });
    return NextResponse.json({ success: true, nomination }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
