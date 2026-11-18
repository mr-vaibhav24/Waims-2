import { NextRequest, NextResponse } from 'next/server';
import { checkBroadcastEligibility, defaultBroadcastEngine } from '@waims/db';
import {
  CreateBroadcastRequestSchema,
  QrateBandOrderSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'broadcasts-read' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    if (searchParams.get('checkEligibility') === '1') {
      const bandRaw = searchParams.get('qrateBand');
      const bandParsed = bandRaw ? QrateBandOrderSchema.safeParse(bandRaw) : null;
      const scoreRaw = searchParams.get('qrateScore');
      const confirmed = searchParams.get('confirmed') === 'true';
      const eligibility = checkBroadcastEligibility({
        qrateBand: bandParsed?.success ? bandParsed.data : null,
        qrateScore: scoreRaw ? Number(scoreRaw) : null,
        assessorConfirmed: confirmed
      });
      return NextResponse.json({ success: true, eligibility }, { status: 200, headers: NO_STORE });
    }

    const requests = defaultBroadcastEngine.listRequests(auth.user);
    return NextResponse.json({ success: true, requests }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}

export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 15, windowMs: 60_000, bucket: 'broadcasts-write' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = CreateBroadcastRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid broadcast request payload', details: parsed.error.issues },
        { status: 400, headers: NO_STORE }
      );
    }

    const created = await defaultBroadcastEngine.createRequest(auth.user, parsed.data, {
      ipAddress: clientIp(request)
    });
    return NextResponse.json({ success: true, request: created }, { status: 201, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
