import { NextRequest, NextResponse } from 'next/server';
import { defaultWebhookEngine } from '@waims/db';
import { WebhookDeliveryStatusSchema, checkRateLimit, toSafeErrorResponse } from '@waims/types';
import { requireUser } from '../../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'webhooks-read' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get('status');
    const parsedStatus = statusParam ? WebhookDeliveryStatusSchema.safeParse(statusParam) : null;
    if (parsedStatus && !parsedStatus.success) {
      return NextResponse.json({ success: false, error: 'Invalid status filter.' }, { status: 400, headers: NO_STORE });
    }

    const deliveries = defaultWebhookEngine.listDeliveries(auth.user, id, {
      status: parsedStatus?.success ? parsedStatus.data : undefined
    });
    return NextResponse.json({ success: true, deliveries }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
