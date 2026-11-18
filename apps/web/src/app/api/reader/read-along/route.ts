import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit } from '@waims/types';
import { workerFetch } from '../../../../lib/api-auth';

const ReadAlongRequestSchema = z.object({
  text: z.string().trim().min(1).max(8000),
  lang: z.enum(['en', 'hi']).default('en'),
  voice: z.enum(['female', 'male']).default('female'),
  rate: z.number().min(0.5).max(2.0).default(1.0),
  requireAligned: z.boolean().optional().default(false),
});

export type ReadAlongTimingSource = 'estimated' | 'aligned';

interface WorkerReadAlongPayload {
  audioUrl: string;
  timings: Array<{ word: string; startMs: number; endMs: number; charIndex: number }>;
  durationMs: number;
  pageHash: string;
  engine: string;
  cached: boolean;
  timingSource?: ReadAlongTimingSource;
  alignerEngine?: string;
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'reader-read-along' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many read-along requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = ReadAlongRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid read-along request' }, { status: 400 });
  }

  try {
    const workerRes = await workerFetch('/tts/read-along', parsed.data, 15_000);
    if (!workerRes.ok) {
      return NextResponse.json(
        { error: 'Read-along audio service is currently unavailable' },
        { status: workerRes.status === 400 ? 400 : 503 }
      );
    }

    const data = (await workerRes.json()) as WorkerReadAlongPayload;
    const timingSource: ReadAlongTimingSource =
      data.timingSource === 'aligned' ? 'aligned' : 'estimated';

    return NextResponse.json({
      audioUrl: `/api/reader/read-along/audio/${encodeURIComponent(data.pageHash)}`,
      timings: data.timings,
      durationMs: data.durationMs,
      pageHash: data.pageHash,
      engine: data.engine,
      cached: data.cached,
      timingSource,
      alignerEngine: data.alignerEngine ?? 'proportional_estimate',
    });
  } catch {
    // Fail closed (503) — never invent audio or timings if the worker is unreachable
    return NextResponse.json(
      { error: 'Read-along audio service is currently unavailable' },
      { status: 503 }
    );
  }
}
