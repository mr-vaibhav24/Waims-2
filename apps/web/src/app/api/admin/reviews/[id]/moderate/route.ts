import { NextRequest, NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { can, ModerateReviewInputSchema } from '@waims/types';
import { requireUser } from '../../../../../../lib/api-auth';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'editorial.assign') && auth.user.role !== 'admin' && auth.user.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = ModerateReviewInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid moderation action', details: parsed.error.issues },
      { status: 400 }
    );
  }

  const statusMap = {
    approve: 'approved',
    reject: 'rejected',
    flag: 'pending',
  } as const;

  const updated = defaultScreenApisStore.moderateReview(id, statusMap[parsed.data.action]);
  if (!updated) {
    return NextResponse.json({ error: 'Review not found' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, review: updated });
}
