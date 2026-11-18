import { NextRequest, NextResponse } from 'next/server';
import { defaultBroadcastEngine } from '@waims/db';
import {
  UpdateBroadcastStageRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'broadcasts-read' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { id } = await context.params;
    const broadcastRequest = defaultBroadcastEngine.getRequest(auth.user, id);
    return NextResponse.json({ success: true, request: broadcastRequest }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'broadcasts-write' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = UpdateBroadcastStageRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid broadcast stage payload', details: parsed.error.issues },
        { status: 400, headers: NO_STORE }
      );
    }

    const updated = await defaultBroadcastEngine.advanceStage(auth.user, id, parsed.data, {
      ipAddress: clientIp(request)
    });
    return NextResponse.json({ success: true, request: updated }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
