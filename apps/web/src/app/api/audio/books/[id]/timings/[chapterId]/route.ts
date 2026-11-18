import { NextRequest, NextResponse } from 'next/server';
import { defaultAlignmentStore } from '@waims/db';
import { checkRateLimit } from '@waims/types';
import { requireUser } from '@/lib/api-auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; chapterId: string }> }
) {
  const { id: bookId, chapterId } = await params;

  // Rate limiting (60 req / min)
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'audio-timings' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  // Security: require either valid signed URL parameters OR an authenticated session
  const searchParams = req.nextUrl.searchParams;
  const expires = searchParams.get('expires');
  const sig = searchParams.get('sig');

  if (expires && sig) {
    const valid = defaultAlignmentStore.verifySignedTimingUrl(
      bookId,
      chapterId,
      parseInt(expires, 10),
      sig
    );
    if (!valid) {
      return NextResponse.json(
        { error: 'Invalid or expired signature for timing data' },
        { status: 403 }
      );
    }
  } else {
    const auth = requireUser(req);
    if ('response' in auth) return auth.response;
  }

  const stored = defaultAlignmentStore.getAlignment(bookId, chapterId);
  if (!stored) {
    return NextResponse.json(
      { error: `Alignment timings for book ${bookId} chapter ${chapterId} not found` },
      { status: 404 }
    );
  }

  return NextResponse.json({
    success: true,
    alignment: stored.result,
    qualityReport: stored.qualityReport,
    createdAt: stored.createdAt,
  });
}

