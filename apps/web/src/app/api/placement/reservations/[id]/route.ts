import { NextRequest, NextResponse } from 'next/server';
import { defaultPlacementReservationService, defaultBlankBookStore } from '@waims/db';
import { checkRateLimit, type UserContext } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'placement-res-get' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const reservation = defaultPlacementReservationService.getReservation(id);
  const isStaff = auth.user.role === 'admin' || auth.user.role === 'super_admin';
  if (!reservation || (!isStaff && reservation.userId !== auth.user.id)) {
    return NextResponse.json({ error: 'Reservation not found' }, { status: 404 });
  }

  const book = defaultBlankBookStore.getBook(reservation.bookId);

  return NextResponse.json({
    success: true,
    reservation,
    book: book
      ? {
          id: book.id,
          title: book.title,
          theme: book.theme,
          stream: book.stream,
          status: book.status,
          priceInr: book.priceInr,
          priceUsd: book.priceUsd,
        }
      : null,
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const sessionUser = auth.user;
  const userContext: UserContext = {
    id: sessionUser.id,
    role: sessionUser.role,
  };

  try {
    const existing = defaultPlacementReservationService.getReservation(id);
    const isStaff = sessionUser.role === 'admin' || sessionUser.role === 'super_admin';
    if (!existing || (!isStaff && existing.userId !== sessionUser.id)) {
      return NextResponse.json({ error: 'Reservation not found' }, { status: 404 });
    }
    const reservation = await defaultPlacementReservationService.cancelReservation(id, userContext);
    return NextResponse.json({ success: true, reservation });
  } catch {
    return NextResponse.json({ error: 'Unable to cancel placement reservation' }, { status: 400 });
  }
}
