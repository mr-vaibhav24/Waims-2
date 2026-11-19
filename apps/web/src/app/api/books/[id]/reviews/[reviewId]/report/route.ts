import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';

export async function POST(_request: Request, context: { params: Promise<{ id: string; reviewId: string }> }) {
  try {
    const { reviewId } = await context.params;
    const updated = defaultScreenApisStore.reportReview(reviewId);
    if (!updated) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    }
    return NextResponse.json({
      ok: true,
      reportedCount: updated.reportedCount,
      hiddenForModeration: updated.status === 'pending',
    });
  } catch {
    return NextResponse.json({ error: 'Failed to report review' }, { status: 500 });
  }
}
