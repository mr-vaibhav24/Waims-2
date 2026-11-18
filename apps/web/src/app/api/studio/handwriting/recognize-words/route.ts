import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@waims/types';
import { requireUser, workerFetch } from '../../../../../lib/api-auth';

const PNG_MAGIC_PREFIX = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_WORD_PNG_BYTES = 1 * 1024 * 1024; // 1 MB per word crop
const MAX_WORDS = 40;

const WordImageSchema = z.object({
  id: z.string().trim().min(1).max(64),
  imageBase64: z.string().min(16),
});

const RecognizeWordsRequestSchema = z.object({
  words: z.array(WordImageSchema).min(1).max(MAX_WORDS),
  langHint: z.enum(['auto', 'hi', 'en']).default('auto'),
});

function validateWordPngBase64(input: string): string | null {
  let clean = input.trim();
  if (clean.startsWith('data:image/png;base64,')) {
    clean = clean.slice('data:image/png;base64,'.length);
  } else if (clean.startsWith('data:')) {
    return null;
  }

  if (clean.length > Math.ceil(MAX_WORD_PNG_BYTES * 1.4) + 64) {
    return null;
  }

  const decoded = Buffer.from(clean, 'base64');
  if (decoded.byteLength < 8 || decoded.byteLength > MAX_WORD_PNG_BYTES) {
    return null;
  }
  if (!decoded.subarray(0, 8).equals(PNG_MAGIC_PREFIX)) {
    return null;
  }
  return clean;
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, {
    limit: 30,
    windowMs: 60_000,
    bucket: 'studio-handwriting-words',
  });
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

  const parsed = RecognizeWordsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid word handwriting payload' }, { status: 400 });
  }

  const sanitizedWords: Array<{ id: string; imageBase64: string }> = [];
  for (const w of parsed.data.words) {
    const cleanPng = validateWordPngBase64(w.imageBase64);
    if (!cleanPng) {
      return NextResponse.json(
        { error: 'Each word must be a valid PNG image under 1 MB' },
        { status: 400 }
      );
    }
    sanitizedWords.push({ id: w.id, imageBase64: cleanPng });
  }

  try {
    const workerRes = await workerFetch(
      '/handwriting/recognize-words',
      {
        words: sanitizedWords,
        langHint: parsed.data.langHint,
      },
      15_000
    );

    if (workerRes.status === 503) {
      return NextResponse.json(
        { error: 'Mixed handwriting recognition service is currently unavailable' },
        { status: 503 }
      );
    }

    if (workerRes.status === 400) {
      return NextResponse.json({ error: 'Invalid word PNG image payload' }, { status: 400 });
    }

    if (!workerRes.ok) {
      return NextResponse.json(
        { error: 'Unable to recognize handwritten words' },
        { status: workerRes.status === 429 ? 429 : 502 }
      );
    }

    const data = (await workerRes.json()) as {
      lineText: string;
      words: Array<{
        wordId: string;
        best: string;
        script: 'hi' | 'en';
        confidence: number;
        candidates: Array<{
          text: string;
          script: 'hi' | 'en';
          confidence: number;
          source: string;
          dictionaryBoosted: boolean;
        }>;
        transliterationDevanagari: string[];
      }>;
      engine: string;
      latencyMs: number;
      stored: boolean;
    };

    return NextResponse.json({
      lineText: data.lineText,
      words: data.words,
      engine: data.engine,
      latencyMs: data.latencyMs,
      stored: false,
    });
  } catch {
    // Fail closed — never invent text when the self-hosted worker or model is offline
    return NextResponse.json(
      { error: 'Mixed handwriting recognition service is currently unavailable' },
      { status: 503 }
    );
  }
}
