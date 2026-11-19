import { NextRequest, NextResponse } from 'next/server';
import { defaultConsultationBookingStore } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const { id } = await context.params;
  const booking = defaultConsultationBookingStore.getBookingForUser(id, {
    id: auth.user.id,
    role: auth.user.role,
  });
  if (!booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  const safeId = booking.id.replace(/[^a-zA-Z0-9_-]/g, '');
  return new NextResponse(booking.icsContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="waims-booking-${safeId}.ics"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
