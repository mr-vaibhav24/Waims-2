import { NextRequest, NextResponse } from 'next/server';
import { defaultWebhookEngine } from '@waims/db';
import {
  CreateWebhookSubscriptionRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'webhooks-read' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const subscriptions = defaultWebhookEngine.listSubscriptions(auth.user);
    return NextResponse.json({ success: true, subscriptions }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}

export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 15, windowMs: 60_000, bucket: 'webhooks-write' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = CreateWebhookSubscriptionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid webhook payload', details: parsed.error.issues },
        { status: 400, headers: NO_STORE }
      );
    }

    const result = defaultWebhookEngine.createSubscription(auth.user, parsed.data, {
      ipAddress: clientIp(request)
    });
    return NextResponse.json({ success: true, ...result }, { status: 201, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
