import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@waims/types';
import { requireUser, workerFetch } from '../../../../../lib/api-auth';

const PNG_MAGIC_PREFIX = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_PNG_BYTES = 2 * 1024 * 1024;

const RecognizeRequestSchema = z.object({
  imageBase64: z.string().min(16),
  lang: z.enum(['en', 'hi']).default('hi'),
});

function validatePngBase64(input: string): string | null {
  let clean = input.trim();
  if (clean.startsWith('data:image/png;base64,')) {
    clean = clean.slice('data:image/png;base64,'.length);
  } else if (clean.startsWith('data:')) {
    return null;
  }

  if (clean.length > Math.ceil(MAX_PNG_BYTES * 1.4) + 64) {
    return null;
  }

  const decoded = Buffer.from(clean, 'base64');
  if (decoded.byteLength < 8 || decoded.byteLength > MAX_PNG_BYTES) {
    return null;
  }
  if (!decoded.subarray(0, 8).equals(PNG_MAGIC_PREFIX)) {
    return null;
  }
  return clean;
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'studio-handwriting' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many handwriting recognition requests' },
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

  const parsed = RecognizeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid handwriting payload' }, { status: 400 });
  }

  const cleanPng = validatePngBase64(parsed.data.imageBase64);
  if (!cleanPng) {
    return NextResponse.json({ error: 'Valid PNG image under 2 MB is required' }, { status: 400 });
  }

  try {
    const workerRes = await workerFetch(
      '/handwriting/recognize',
      {
        image_base64: cleanPng,
        lang: parsed.data.lang,
      },
      12_000
    );

    if (workerRes.status === 503) {
      return NextResponse.json(
        { error: 'Hindi handwriting recognition service is currently unavailable' },
        { status: 503 }
      );
    }

    if (!workerRes.ok) {
      return NextResponse.json(
        { error: 'Unable to recognize handwriting' },
        { status: workerRes.status === 429 ? 429 : 502 }
      );
    }

    const data = (await workerRes.json()) as {
      text: string;
      lang: 'en' | 'hi';
      engine: string;
      latency_ms: number;
      stored: boolean;
    };

    return NextResponse.json({
      text: data.text,
      lang: data.lang,
      engine: data.engine,
      latencyMs: data.latency_ms,
      stored: false,
    });
  } catch {
    // Fail closed — never invent text when the worker or model is offline
    return NextResponse.json(
      { error: 'Hindi handwriting recognition service is currently unavailable' },
      { status: 503 }
    );
  }
}
