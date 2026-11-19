import { NextRequest, NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { AuthorReplyInputSchema, checkRateLimit } from '@waims/types';
import { requireUser } from '../../../../../../../lib/api-auth';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string; reviewId: string }> }
) {
  const rl = checkRateLimit(request, { limit: 10, windowMs: 60_000, bucket: 'review-author-reply' });
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const auth = requireUser(request);
  const { reviewId } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = AuthorReplyInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid author reply', details: parsed.error.issues },
      { status: 400 }
    );
  }

  const authorName = !('response' in auth) ? auth.user.name : ((body as Record<string, unknown>).authorName as string || 'Author');
  const review = defaultScreenApisStore.addAuthorReply(reviewId, authorName, parsed.data.body);
  if (!review) {
    return NextResponse.json({ error: 'Review not found' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, review });
}
