import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, PublishingCheckoutSchema } from '@waims/types';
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
  const rate = checkRateLimit(req, { limit: 15, windowMs: 60_000, bucket: 'studio-publish-checkout' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many checkout requests' },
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

  const parsed = PublishingCheckoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid publishing checkout payload' }, { status: 400 });
  }

  const { submissionId } = await context.params;
  try {
    const order = await defaultPublishingAgreementStore.completeCheckoutAndPublish(
      submissionId,
      parsed.data,
      { id: auth.user.id, name: auth.user.name, role: auth.user.role }
    );
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json(
        { error: 'Publishing checkout refused', code: meta.code },
        { status: meta.status }
      );
    }
    return NextResponse.json({ error: 'Failed to complete publishing checkout' }, { status: 500 });
  }
}
