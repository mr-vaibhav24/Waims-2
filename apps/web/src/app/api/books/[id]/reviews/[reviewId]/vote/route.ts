import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';

export async function POST(_request: Request, context: { params: Promise<{ id: string; reviewId: string }> }) {
  try {
    const { reviewId } = await context.params;
    const updated = defaultScreenApisStore.voteReviewHelpful(reviewId);
    if (!updated) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, helpfulVotes: updated.helpfulVotes });
  } catch {
    return NextResponse.json({ error: 'Failed to record vote' }, { status: 500 });
  }
}
