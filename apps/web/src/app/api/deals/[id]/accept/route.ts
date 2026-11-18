import { NextRequest, NextResponse } from 'next/server';
import { defaultDealPipelineEngine } from '@waims/db';
import {
  AcceptDealQuoteRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * POST /api/deals/[id]/accept
 * Accepts the active quote, marks the deal as won, and creates a payment checkout order.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 15, windowMs: 60_000, bucket: 'deals-accept' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { id } = await context.params;
    const rawText = await request.text();
    const body = rawText.trim() ? JSON.parse(rawText) : {};
    const parsed = AcceptDealQuoteRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid accept-quote payload',
          details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const result = await defaultDealPipelineEngine.acceptQuoteAndWin(auth.user, id, parsed.data, {
      ipAddress: clientIp(request)
    });

    return NextResponse.json({ success: true, ...result }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
