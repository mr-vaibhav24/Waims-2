import { NextRequest, NextResponse } from 'next/server';
import { defaultEventTicketingEngine } from '@waims/db';
import {
  CreateTicketTypeRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * GET /api/tickets/types?eventId=...
 * Publicly lists open ticket types (open to anyone — never gated on nominations).
 */
export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 120, windowMs: 60_000, bucket: 'tickets-types-read' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  try {
    const { searchParams } = new URL(request.url);
    const eventId = searchParams.get('eventId') || undefined;
    const ticketTypes = defaultEventTicketingEngine.listTicketTypes(eventId);
    return NextResponse.json({ success: true, ticketTypes }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}

/**
 * POST /api/tickets/types
 * Admin-only creation of event ticket tiers.
 */
export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'tickets-types-write' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = CreateTicketTypeRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid ticket type payload',
          details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const ticketType = defaultEventTicketingEngine.createTicketType(auth.user, parsed.data, {
      ipAddress: clientIp(request)
    });
    return NextResponse.json({ success: true, ticketType }, { status: 201, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
