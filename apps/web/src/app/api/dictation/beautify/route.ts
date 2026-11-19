import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@waims/types';
import { requireUser, workerFetch } from '../../../../lib/api-auth';

const BeautifyRequestSchema = z.object({
  text: z.string().trim().min(1).max(10_000),
  lang: z.enum(['auto', 'hi', 'en', 'hinglish']).default('auto'),
  ticketId: z.string().trim().optional(),
  documentId: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) {
    return auth.response;
  }

  const rate = checkRateLimit(req, {
    limit: 30,
    windowMs: 60_000,
    bucket: 'dictation-beautify',
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many dictation beautify requests' },
      {
        status: 429,
        headers: { 'Retry-After': String(rate.resetInSeconds) },
      }
    );
  }

  try {
    const rawBody = await req.json().catch(() => ({}));
    const parseResult = BeautifyRequestSchema.safeParse(rawBody);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'Invalid request payload', details: parseResult.error.flatten() },
        { status: 400 }
      );
    }

    const { text, lang } = parseResult.data;

    // Call worker dictation beautify service with author context
    const workerRes = await workerFetch(
      '/dictation/beautify',
      {
        text,
        lang,
        user_id: auth.user.id,
      },
      15_000
    );

    if (!workerRes.ok) {
      if (workerRes.status === 503) {
        return NextResponse.json(
          { error: 'Voice dictation AI service is temporarily unavailable' },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { error: 'Failed to beautify dictation text' },
        { status: 502 }
      );
    }

    const data = await workerRes.json();
    return NextResponse.json({
      success: true,
      originalText: data.originalText,
      beautifiedText: data.beautifiedText,
      suggestions: data.suggestions,
      language: data.language,
      provider: data.provider,
    });
  } catch {
    return NextResponse.json(
      { error: 'Dictation beautify internal service error' },
      { status: 500 }
    );
  }
}
