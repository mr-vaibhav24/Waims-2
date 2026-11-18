import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, clientIp, RequestManuscriptReviewSchema } from '@waims/types';
import { defaultManuscriptUploadStore } from '@waims/db';
import { requireUser } from '../../../../../../lib/api-auth';

function readErrorMeta(err: unknown): { code: string; status: number } | null {
  if (typeof err === 'object' && err !== null && 'code' in err && 'status' in err) {
    const rec = err as { code: unknown; status: unknown };
    if (typeof rec.code === 'string' && typeof rec.status === 'number') {
      return { code: rec.code, status: rec.status };
    }
  }
  return null;
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, { limit: 15, windowMs: 60_000, bucket: 'studio-manuscript-review' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many review requests' },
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

  const parsed = RequestManuscriptReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Original, unpublished work declaration must be accepted before requesting review',
        code: 'DECLARATION_REQUIRED',
      },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  try {
    const manuscript = await defaultManuscriptUploadStore.requestReview(id, parsed.data, {
      id: auth.user.id,
      name: auth.user.name,
      role: auth.user.role,
      ipAddress: clientIp(req),
    });
    return NextResponse.json({ manuscript });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json(
        { error: 'Unable to request review for manuscript', code: meta.code },
        { status: meta.status }
      );
    }
    return NextResponse.json({ error: 'Failed to submit manuscript for review' }, { status: 500 });
  }
}
