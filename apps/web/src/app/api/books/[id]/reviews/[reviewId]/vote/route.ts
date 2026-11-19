import { NextRequest, NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { checkRateLimit } from '@waims/types';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string; reviewId: string }> }
) {
  const rl = checkRateLimit(request, { limit: 30, windowMs: 60_000, bucket: 'review-vote' });
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const { reviewId } = await context.params;
  const review = defaultScreenApisStore.voteReviewHelpful(reviewId);
  if (!review) {
    return NextResponse.json({ error: 'Review not found' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, helpfulVotes: review.helpfulVotes });
}
