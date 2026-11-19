import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { AuthorReplyInputSchema } from '@waims/types';

export async function POST(request: Request, context: { params: Promise<{ id: string; reviewId: string }> }) {
  try {
    const { reviewId } = await context.params;
    const body = await request.json();

    const parsed = AuthorReplyInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid reply content', details: parsed.error.issues }, { status: 400 });
    }

    const authorName = body.authorName || 'Author';
    const updated = defaultScreenApisStore.addAuthorReply(reviewId, authorName, parsed.data.body);
    if (!updated) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, review: updated });
  } catch {
    return NextResponse.json({ error: 'Failed to post author reply' }, { status: 500 });
  }
}
