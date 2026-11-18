import { NextRequest, NextResponse } from 'next/server';
import { defaultEventTicketingEngine } from '@waims/db';
import {
  CheckInTicketRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * POST /api/tickets/checkin
 * Check-in staff scans signed QR token once; rejects reused or tampered tokens.
 */
export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'tickets-checkin' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = CheckInTicketRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid QR check-in payload.' }, { status: 400, headers: NO_STORE });
    }

    const ticket = defaultEventTicketingEngine.checkInTicket(auth.user, parsed.data, {
      ipAddress: clientIp(request)
    });
    return NextResponse.json({ success: true, ticket }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
