import { NextRequest, NextResponse } from 'next/server';
import { defaultPlacementReservationService } from '@waims/db';
import { requireUser } from '@/lib/api-auth';

export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const sessionUser = auth.user;
  if (sessionUser.role !== 'admin' && sessionUser.role !== 'super_admin') {
    return NextResponse.json(
      { error: 'Forbidden: Admin privilege required to trigger expired reservation sweep' },
      { status: 403 }
    );
  }

  try {
    const swept = await defaultPlacementReservationService.sweepExpiredReservations();
    return NextResponse.json({ success: true, sweptReservationsCount: swept });
  } catch {
    return NextResponse.json({ error: 'Unable to sweep expired reservations' }, { status: 500 });
  }
}
