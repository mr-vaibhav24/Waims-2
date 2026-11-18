import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@waims/types';
import { defaultConsultationBookingStore } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

const CancelBookingSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'bookings-cancel' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  let reason: string | undefined;
  try {
    const raw = await req.text();
    if (raw.trim().length > 0) {
      const parsed = CancelBookingSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid cancellation payload' }, { status: 400 });
      }
      reason = parsed.data.reason;
    }
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { id } = await params;
  const cancelled = defaultConsultationBookingStore.cancelBooking(
    id,
    { id: auth.user.id, role: auth.user.role },
    reason
  );
  if (!cancelled) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  return NextResponse.json({ booking: cancelled });
}
