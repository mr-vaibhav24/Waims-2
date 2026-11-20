import { NextRequest, NextResponse } from 'next/server';
import { AvailableSlotsQuerySchema, checkRateLimit } from '@waims/types';
import {
  DEFAULT_CONSULTATION_HOST_ID,
  defaultConsultationBookingStore,
  routeConsultationHost,
  SchedulingStoreError,
} from '@waims/db';

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 120, windowMs: 60_000, bucket: 'bookings-slots' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const sp = req.nextUrl.searchParams;
  const type = sp.get('type')?.trim();
  const hostId = sp.get('hostId')?.trim() || (type ? routeConsultationHost(type) : DEFAULT_CONSULTATION_HOST_ID);
  const fromDate = sp.get('fromDate')?.trim() || new Date().toISOString().slice(0, 10);
  const toDate =
    sp.get('toDate')?.trim() ||
    new Date(Date.parse(`${fromDate}T00:00:00Z`) + 6 * 86_400_000).toISOString().slice(0, 10);
  const timezone = sp.get('timezone')?.trim() || 'Asia/Kolkata';

  const parsed = AvailableSlotsQuerySchema.safeParse({ hostId, fromDate, toDate, timezone });
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid slot query parameters', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const slots = defaultConsultationBookingStore.getAvailableSlots(parsed.data);
    return NextResponse.json({
      hostId: parsed.data.hostId,
      timezone,
      fromDate: parsed.data.fromDate,
      toDate: parsed.data.toDate,
      slots,
    });
  } catch (err) {
    if (err instanceof SchedulingStoreError) {
      return NextResponse.json({ error: 'Invalid slot query', code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Unable to compute available slots' }, { status: 500 });
  }
}
