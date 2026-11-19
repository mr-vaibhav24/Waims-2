import { NextRequest, NextResponse } from 'next/server';
import { BreachCancellationSchema, checkRateLimit } from '@waims/types';
import { defaultPublishingAgreementStore } from '@waims/db';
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
  context: { params: Promise<{ submissionId: string }> }
) {
  const rate = checkRateLimit(req, { limit: 15, windowMs: 60_000, bucket: 'admin-publish-breach' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const isStaff = auth.user.role === 'admin' || auth.user.role === 'super_admin';
  if (!isStaff) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = BreachCancellationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid breach cancellation payload' }, { status: 400 });
  }

  const { submissionId } = await context.params;
  try {
    const order = await defaultPublishingAgreementStore.cancelForOriginalityBreach(
      submissionId,
      parsed.data,
      { id: auth.user.id, role: auth.user.role }
    );
    return NextResponse.json({ order });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json(
        { error: 'Breach cancellation failed', code: meta.code },
        { status: meta.status }
      );
    }
    return NextResponse.json({ error: 'Failed to cancel publication' }, { status: 500 });
  }
}
