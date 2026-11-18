import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, CreateBookingRequestSchema } from '@waims/types';
import { defaultConsultationBookingStore, SchedulingStoreError } from '@waims/db';
import { requireUser } from '../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'bookings-list' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const isStaff = auth.user.role === 'admin' || auth.user.role === 'super_admin';
  const bookings = defaultConsultationBookingStore.listForUser(auth.user.id, isStaff);
  return NextResponse.json({ bookings });
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 20, windowMs: 60_000, bucket: 'bookings-create' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = CreateBookingRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid booking request', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const booking = defaultConsultationBookingStore.createBooking(parsed.data, {
      id: auth.user.id,
      email: auth.user.email,
      name: auth.user.name,
    });
    return NextResponse.json({ booking }, { status: 201 });
  } catch (err) {
    if (err instanceof SchedulingStoreError) {
      return NextResponse.json(
        {
          error:
            err.code === 'SLOT_UNAVAILABLE'
              ? 'Selected time slot is already booked'
              : 'Invalid booking request',
          code: err.code,
        },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: 'Unable to create booking' }, { status: 500 });
  }
}
