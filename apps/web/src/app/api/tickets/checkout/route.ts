import { NextRequest, NextResponse } from 'next/server';
import { defaultAuthEngine, defaultEventTicketingEngine } from '@waims/db';
import {
  CheckoutEventTicketRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * POST /api/tickets/checkout
 * Open to anyone (logged-in user or public guest) to buy event tickets with GST + checkout order.
 */
export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'tickets-checkout' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  try {
    const token = request.cookies.get('waims_session')?.value;
    const session = token ? defaultAuthEngine.validateSession(token) : null;

    const body = await request.json();
    const parsed = CheckoutEventTicketRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid ticket checkout payload',
          details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const result = await defaultEventTicketingEngine.checkoutTickets(parsed.data, {
      buyerUserId: session?.user.id,
      ipAddress: clientIp(request)
    });

    return NextResponse.json({ success: true, ...result }, { status: 201, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
