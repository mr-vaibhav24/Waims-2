import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@waims/types';

const PAGE_HASH_RE = /^[a-f0-9]{32}$/;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ pageHash: string }> }
) {
  const rate = checkRateLimit(req, { limit: 120, windowMs: 60_000, bucket: 'reader-read-along-audio' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const { pageHash } = await params;
  if (!PAGE_HASH_RE.test(pageHash)) {
    return NextResponse.json({ error: 'Invalid audio hash' }, { status: 400 });
  }

  const workerUrl = process.env.WORKER_URL || 'http://127.0.0.1:8000';
  const headers: Record<string, string> = {};
  if (process.env.WORKER_INTERNAL_TOKEN) {
    headers['X-Internal-Token'] = process.env.WORKER_INTERNAL_TOKEN;
  }

  try {
    const res = await fetch(`${workerUrl}/tts/read-along/audio/${pageHash}`, {
      headers,
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404) {
      return NextResponse.json({ error: 'Cached read-along audio not found' }, { status: 404 });
    }
    if (!res.ok) {
      return NextResponse.json({ error: 'Read-along audio unavailable' }, { status: 503 });
    }

    const buf = await res.arrayBuffer();
    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': res.headers.get('content-type') || 'audio/wav',
        'Cache-Control': 'public, max-age=86400, immutable',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Read-along audio unavailable' }, { status: 503 });
  }
}
