import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { SubmitReviewInputSchema } from '@waims/types';

function checkSpamOrAbuse(title: string, body: string): boolean {
  const content = `${title} ${body}`.toLowerCase();
  const spamKeywords = ['viagra', 'casino', 'free crypto', 't.me/', 'wa.me/', 'loan offer', 'http://', 'https://'];
  return spamKeywords.some((word) => content.includes(word));
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const result = defaultScreenApisStore.getBookReviews(id);

  // Calculate star distribution (1 to 5 stars)
  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const r of result.reviews) {
    if (r.rating >= 1 && r.rating <= 5) {
      distribution[r.rating] = (distribution[r.rating] || 0) + 1;
    }
  }

  return NextResponse.json({
    ...result,
    distribution,
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const parsed = SubmitReviewInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid review payload', details: parsed.error.issues }, { status: 400 });
    }

    const userId = body.userId || 'reader-user';
    const userName = body.userName || 'Anonymous Reader';
    const authorId = body.authorId;
    const readProgressPct = Number(body.readProgressPct ?? 0);
    const audioListenedMinutes = Number(body.audioListenedMinutes ?? 0);

    // Rule: Authors cannot review their own work
    if (authorId && userId === authorId) {
      return NextResponse.json({ error: 'Authors cannot review their own work (SELF_REVIEW_PROHIBITED)' }, { status: 403 });
    }

    // Rule: Verified reader badge when user read >= 30% or listened >= 10 minutes
    const isVerifiedReader = readProgressPct >= 30 || audioListenedMinutes >= 10;

    const review = defaultScreenApisStore.submitReview(id, userId, userName, parsed.data, {
      authorId,
      isVerifiedReader,
    });

    // AI spam/abuse pre-filter
    const hasSpam = checkSpamOrAbuse(parsed.data.title, parsed.data.body);
    if (!hasSpam) {
      // Auto-approve if pre-filter passes
      defaultScreenApisStore.moderateReview(review.id, 'approved');
      review.status = 'approved';
    }

    return NextResponse.json({ ok: true, review, autoApproved: !hasSpam }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to submit review';
    if (message === 'SELF_REVIEW_PROHIBITED') {
      return NextResponse.json({ error: 'Authors cannot review their own work' }, { status: 403 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
