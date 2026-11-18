import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { SubmitReviewInputSchema } from '@waims/types';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const result = defaultScreenApisStore.getBookReviews(id);
  return NextResponse.json(result);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = SubmitReviewInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid review payload', details: parsed.error.issues }, { status: 400 });
    }
    const review = defaultScreenApisStore.submitReview(id, 'reader-anon', 'Verified Reader', parsed.data);
    return NextResponse.json({ ok: true, review }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to submit review' }, { status: 500 });
  }
}

