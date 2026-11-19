import { NextRequest, NextResponse } from 'next/server';
import { defaultConsultationBookingStore, routeConsultationHost } from '@waims/db';

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const type = sp.get('type')?.trim() || 'publishing_consultation';
  const email = sp.get('email')?.trim() || sp.get('userId')?.trim() || 'guest@example.com';

  const hostId = routeConsultationHost(type);
  const eligibility = defaultConsultationBookingStore.checkFirstCallFree(email, type);

  return NextResponse.json({
    ok: true,
    type,
    hostId,
    email,
    isFree: eligibility.isFree,
    feePaise: eligibility.feePaise,
    priceFormatted: eligibility.isFree ? 'Free (First Call Free)' : '₹1,499 + GST',
  });
}
