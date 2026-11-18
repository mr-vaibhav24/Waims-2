import { NextRequest, NextResponse } from 'next/server';
import { defaultWebhookEngine } from '@waims/db';
import {
  ReplayWebhookDeliveryRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'webhooks-replay' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = ReplayWebhookDeliveryRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'deliveryId is required.' }, { status: 400, headers: NO_STORE });
    }

    const delivery = await defaultWebhookEngine.replayDelivery(
      auth.user,
      id,
      parsed.data.deliveryId,
      { ipAddress: clientIp(request) }
    );
    return NextResponse.json({ success: true, delivery }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
