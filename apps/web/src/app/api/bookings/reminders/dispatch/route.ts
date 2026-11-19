import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@waims/types';
import { defaultConsultationBookingStore } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 10, windowMs: 60_000, bucket: 'bookings-reminders-dispatch' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const isStaff = auth.user.role === 'admin' || auth.user.role === 'super_admin';
  if (!isStaff) {
    return NextResponse.json({ error: 'Staff access required' }, { status: 403 });
  }

  let nowMs: number | undefined;
  try {
    const raw = await req.text();
    if (raw.trim().length > 0) {
      const body = JSON.parse(raw);
      if (typeof body.nowMs === 'number') {
        nowMs = body.nowMs;
      }
    }
  } catch {
    // Ignore empty/invalid body and use Date.now()
  }

  const dispatched = await defaultConsultationBookingStore.dispatchDueReminders({ nowMs });
  return NextResponse.json({ success: true, count: dispatched.length, dispatched });
}
