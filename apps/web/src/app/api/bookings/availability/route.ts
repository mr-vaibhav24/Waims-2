import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, HostAvailabilityRuleSchema } from '@waims/types';
import {
  DEFAULT_CONSULTATION_HOST_ID,
  defaultConsultationBookingStore,
  SchedulingStoreError,
} from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 120, windowMs: 60_000, bucket: 'bookings-availability-get' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const hostId = req.nextUrl.searchParams.get('hostId')?.trim() || DEFAULT_CONSULTATION_HOST_ID;
  const availability = defaultConsultationBookingStore.getHostAvailability(hostId);
  if (!availability) {
    return NextResponse.json({ error: 'Host availability not found' }, { status: 404 });
  }
  return NextResponse.json({ availability });
}

export async function PUT(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = HostAvailabilityRuleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid host availability payload' }, { status: 400 });
  }

  const isStaff = auth.user.role === 'admin' || auth.user.role === 'super_admin';
  if (!isStaff && parsed.data.hostId !== auth.user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const availability = defaultConsultationBookingStore.setHostAvailability(parsed.data);
    return NextResponse.json({ availability });
  } catch (err) {
    if (err instanceof SchedulingStoreError) {
      return NextResponse.json({ error: 'Invalid timezone or availability rule', code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to update host availability' }, { status: 500 });
  }
}
