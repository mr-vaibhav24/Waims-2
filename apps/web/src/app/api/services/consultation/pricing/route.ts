import { NextRequest, NextResponse } from 'next/server';
import { defaultConsultationBookingStore, routeConsultationHost } from '@waims/db';
import { checkRateLimit } from '@waims/types';
import { requireUser } from '../../../../../lib/api-auth';

/**
 * GET /api/services/consultation/pricing?type=raw_to_fine
 * Checks if the caller has a free consultation entitlement for the requested type.
 */
export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'consultation-pricing' });
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const auth = requireUser(request);
  const type = request.nextUrl.searchParams.get('type') || 'publishing_consultation';
  const guestId = !('response' in auth) ? auth.user.id : (request.nextUrl.searchParams.get('guestId') || 'guest-anon');

  const pricing = defaultConsultationBookingStore.checkFirstCallFree(guestId, type);
  const hostId = routeConsultationHost(type);

  return NextResponse.json({
    type,
    hostId,
    isFirstCallFree: pricing.isFree,
    feePaise: pricing.feePaise,
    currency: 'INR',
    formattedPrice: pricing.isFree ? 'Free (First Call)' : '₹1,499 + GST',
  });
}
