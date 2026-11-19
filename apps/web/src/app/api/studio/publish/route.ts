import { NextRequest, NextResponse } from 'next/server';
import { can, checkRateLimit, PublishBookSchema } from '@waims/types';
import { defaultPublishPipelineService } from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 20, windowMs: 60_000, bucket: 'studio-publish' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = PublishBookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid publish request payload' },
      { status: 400 }
    );
  }

  const isOwner = auth.user.id === parsed.data.authorId;
  const isStaff =
    auth.user.role === 'admin' ||
    auth.user.role === 'super_admin' ||
    can(auth.user, 'editorial.assign');

  if (!isOwner && !isStaff) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const result = await defaultPublishPipelineService.publishApprovedBook(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
    });
    return NextResponse.json({ result }, { status: 200 });
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'code' in err && 'status' in err) {
      const errObj = err as { code: string; status: number };
      const clientMessage =
        errObj.code === 'NOT_APPROVED'
          ? 'Book has not received final editorial approval'
          : errObj.code === 'SUBMISSION_NOT_FOUND'
          ? 'Submission record not found'
          : 'Publishing failed';
      return NextResponse.json({ error: clientMessage }, { status: errObj.status });
    }
    return NextResponse.json({ error: 'Failed to publish book' }, { status: 500 });
  }
}
