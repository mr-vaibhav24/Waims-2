import { NextRequest, NextResponse } from 'next/server';
import { defaultPlacementReservationService } from '@waims/db';
import { CreatePlacementReservationRequestSchema, checkRateLimit, type UserContext } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 20, windowMs: 60_000, bucket: 'placement-reserve' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const sessionUser = auth.user;
  const userContext: UserContext = {
    id: sessionUser.id,
    role: sessionUser.role,
  };

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = CreatePlacementReservationRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid reservation request', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const reservation = await defaultPlacementReservationService.createReservation(
      parsed.data,
      userContext
    );

    return NextResponse.json({
      success: true,
      reservation,
      checkoutUrl: `/checkout?reservationId=${reservation.id}&amount=${reservation.feeInr}`,
    }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to create placement reservation' }, { status: 400 });
  }
}
