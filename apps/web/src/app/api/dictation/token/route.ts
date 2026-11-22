import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@waims/types';
import { createDictationToken } from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

const DictationTokenRequestSchema = z.object({
  projectId: z.string().trim().min(1).max(128).default('default-project'),
});

export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) {
    return auth.response;
  }

  const rate = checkRateLimit(req, {
    limit: 20,
    windowMs: 60_000,
    bucket: 'dictation-token-issuance',
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many dictation token requests' },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.resetInSeconds) },
      }
    );
  }

  try {
    const rawBody = await req.json().catch(() => ({}));
    const parseResult = DictationTokenRequestSchema.safeParse(rawBody);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Invalid request payload', details: parseResult.error.flatten() },
        { status: 400 }
      );
    }

    const { projectId } = parseResult.data;
    const ttlSeconds = 300; // 5 minutes
    const token = createDictationToken(auth.user.id, projectId, ttlSeconds);
    const expiresAtMs = Date.now() + ttlSeconds * 1000;

    const workerWsUrl =
      process.env.NEXT_PUBLIC_WORKER_WS_URL ||
      process.env.WORKER_WS_URL ||
      'ws://127.0.0.1:8000/dictation/stream';

    return NextResponse.json({
      success: true,
      token,
      expiresAtMs,
      wsUrl: workerWsUrl,
      userId: auth.user.id,
      projectId,
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to issue dictation token' },
      { status: 500 }
    );
  }
}
