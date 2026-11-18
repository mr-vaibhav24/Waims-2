import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, RecommendationTrackingEventSchema } from '@waims/types';
import { RecommendationsEngine } from '@waims/db';
import { workerFetch } from '@/lib/api-auth';

const g_recs = globalThis as unknown as { __waimsRecommendationsEngine?: RecommendationsEngine };

export async function POST(request: NextRequest) {
  try {
    const rate = checkRateLimit(request, { limit: 120, windowMs: 60_000, bucket: 'recs-track' });
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: 'Rate limit exceeded' },
        { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds || 60) } }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parseResult = RecommendationTrackingEventSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid tracking event payload' },
        { status: 400 }
      );
    }

    const event = parseResult.data;
    const engine = (g_recs.__waimsRecommendationsEngine ??= new RecommendationsEngine([]));
    engine.trackEvent(event);

    try {
      await workerFetch('/ai/recommendations/track', {
        event_type: event.eventType,
        user_id: event.userId,
        book_id: event.bookId,
        variant: event.variant,
        position: event.position,
        timestamp: event.timestamp || new Date().toISOString(),
      }, 2000);
    } catch {
      // Worker optional; already recorded in process engine
    }

    return NextResponse.json({ success: true, status: 'recorded' });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Unable to record tracking event' },
      { status: 500 }
    );
  }
}
