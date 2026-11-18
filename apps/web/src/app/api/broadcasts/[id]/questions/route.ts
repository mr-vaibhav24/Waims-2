import { NextRequest, NextResponse } from 'next/server';
import { defaultBroadcastEngine } from '@waims/db';
import {
  EditBroadcastQuestionsRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * POST /api/broadcasts/[id]/questions
 * Media team triggers AI Gateway interview question generation (fails closed 503 if unavailable).
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 10, windowMs: 60_000, bucket: 'broadcasts-ai-gen' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { id } = await context.params;
    const result = await defaultBroadcastEngine.generateQuestions(auth.user, id, {
      ipAddress: clientIp(request)
    });
    return NextResponse.json({ success: true, ...result }, { status: 201, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}

/**
 * PUT /api/broadcasts/[id]/questions
 * Media team saves an edited version of the interview questions (preserving history).
 */
export async function PUT(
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
    const parsed = EditBroadcastQuestionsRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid questions payload', details: parsed.error.issues },
        { status: 400, headers: NO_STORE }
      );
    }

    const result = defaultBroadcastEngine.editQuestions(auth.user, id, parsed.data, {
      ipAddress: clientIp(request)
    });
    return NextResponse.json({ success: true, ...result }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
