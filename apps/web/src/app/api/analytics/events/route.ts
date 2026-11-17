import { NextRequest, NextResponse } from 'next/server';
import { AnalyticsEventBatchSchema, AnalyticsEventSchema, checkRateLimit } from '@waims/types';
import { defaultAnalyticsEngine, hasTrackingConsent } from '@waims/db';

export async function POST(request: NextRequest) {
  // Rate limiting to prevent counter inflation (OWASP A06): 200 event batches per minute per IP
  const rateLimit = checkRateLimit(request, { limit: 200, windowMs: 60000 });
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: 'Analytics rate limit exceeded' }, { status: 429 });
  }

  try {
    const body = await request.json();
    const userAgent = request.headers.get('user-agent');
    const dnt = !hasTrackingConsent(request.headers);

    // Support both single event and batch payloads
    let eventsList = [];
    if (body.events && Array.isArray(body.events)) {
      const parsedBatch = AnalyticsEventBatchSchema.safeParse(body);
      if (!parsedBatch.success) {
        return NextResponse.json(
          { error: 'Invalid event batch format', details: parsedBatch.error.issues },
          { status: 400 }
        );
      }
      eventsList = parsedBatch.data.events;
    } else {
      const parsedSingle = AnalyticsEventSchema.safeParse(body);
      if (!parsedSingle.success) {
        return NextResponse.json(
          { error: 'Invalid event format', details: parsedSingle.error.issues },
          { status: 400 }
        );
      }
      eventsList = [parsedSingle.data];
    }

    const result = defaultAnalyticsEngine.ingestBatch(eventsList, {
      userAgent: userAgent || undefined,
      dnt
    });

    return NextResponse.json({
      success: true,
      accepted: result.acceptedCount,
      droppedBots: result.droppedBots
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Analytics error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
