import { NextRequest, NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { checkRateLimit, SubmitReviewInputSchema, toSafeErrorResponse } from '@waims/types';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const url = new URL(request.url);
  if (url.searchParams.get('format') === 'jsonld') {
    const jsonLd = defaultScreenApisStore.getReviewJsonLd(id, id);
    return NextResponse.json(jsonLd);
  }
  const result = defaultScreenApisStore.getBookReviews(id);
  return NextResponse.json(result);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'book-reviews-submit' });
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = SubmitReviewInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid review payload', details: parsed.error.issues },
        { status: 400 }
      );
    }

    const auth = requireUser(request);
    const userId = !('response' in auth) ? auth.user.id : (body.userId || 'reader-anon');
    const userName = !('response' in auth) ? auth.user.name : (body.userName || 'Verified Reader');
    const authorId = body.authorId as string | undefined;

    try {
      const review = defaultScreenApisStore.submitReview(
        id,
        userId,
        userName,
        parsed.data,
        {
          authorId,
          isVerifiedReader: body.verifiedReader ?? true,
        }
      );
      return NextResponse.json({ ok: true, review }, { status: 201 });
    } catch (err) {
      if (err instanceof Error && err.message === 'SELF_REVIEW_PROHIBITED') {
        return NextResponse.json(
          { error: 'Authors cannot review their own publication' },
          { status: 403 }
        );
      }
      throw err;
    }
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}

