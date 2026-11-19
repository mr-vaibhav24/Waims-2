import { NextRequest, NextResponse } from 'next/server';
import { AcceptPublishingAgreementSchema, checkRateLimit, clientIp } from '@waims/types';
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
  const rate = checkRateLimit(req, { limit: 20, windowMs: 60_000, bucket: 'studio-agreement-accept' });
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

  const parsed = AcceptPublishingAgreementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid agreement acceptance payload' }, { status: 400 });
  }

  const { submissionId } = await context.params;
  try {
    const acceptance = await defaultPublishingAgreementStore.acceptAgreement(
      submissionId,
      parsed.data,
      {
        id: auth.user.id,
        name: auth.user.name,
        role: auth.user.role,
        ipAddress: clientIp(req),
        userAgent: req.headers.get('user-agent'),
      }
    );
    return NextResponse.json({ acceptance }, { status: 201 });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json(
        { error: 'Agreement acceptance rejected', code: meta.code },
        { status: meta.status }
      );
    }
    return NextResponse.json({ error: 'Failed to record agreement acceptance' }, { status: 500 });
  }
}
