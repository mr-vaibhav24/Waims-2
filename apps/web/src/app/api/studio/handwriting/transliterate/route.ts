import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@waims/types';
import { requireUser, workerFetch } from '../../../../../lib/api-auth';

const TransliterateRequestSchema = z.object({
  text: z.string().trim().min(1).max(120),
  topK: z.number().int().min(1).max(5).default(3),
});

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, {
    limit: 60,
    windowMs: 60_000,
    bucket: 'studio-handwriting-transliterate',
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many transliteration requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = TransliterateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid transliteration payload' }, { status: 400 });
  }

  try {
    const workerRes = await workerFetch(
      '/handwriting/transliterate',
      {
        text: parsed.data.text,
        topK: parsed.data.topK,
      },
      8_000
    );

    if (workerRes.status === 503) {
      return NextResponse.json(
        { error: 'Hindi transliteration service is currently unavailable' },
        { status: 503 }
      );
    }

    if (!workerRes.ok) {
      return NextResponse.json(
        { error: 'Unable to transliterate text' },
        { status: workerRes.status === 429 ? 429 : 502 }
      );
    }

    const data = (await workerRes.json()) as {
      sourceText: string;
      candidates: string[];
      engine: string;
    };

    return NextResponse.json({
      sourceText: data.sourceText,
      candidates: data.candidates,
      engine: data.engine,
    });
  } catch {
    // Fail closed — never fabricate Devanagari candidates if IndicXlit is unavailable
    return NextResponse.json(
      { error: 'Hindi transliteration service is currently unavailable' },
      { status: 503 }
    );
  }
}
