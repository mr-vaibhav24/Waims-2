import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';

export async function GET() {
  const pending = defaultScreenApisStore.listPendingReviews();
  return NextResponse.json({ ok: true, pending, total: pending.length });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { reviewId, action } = body as {
      reviewId: string;
      action: 'approved' | 'rejected' | 'deleted' | 'pending';
    };

    if (!reviewId || !action) {
      return NextResponse.json({ error: 'reviewId and action required' }, { status: 400 });
    }

    const moderated = defaultScreenApisStore.moderateReview(reviewId, action);
    if (!moderated) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, review: moderated });
  } catch {
    return NextResponse.json({ error: 'Failed to moderate review' }, { status: 500 });
  }
}
