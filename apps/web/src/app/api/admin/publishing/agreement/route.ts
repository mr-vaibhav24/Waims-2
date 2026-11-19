import { NextRequest, NextResponse } from 'next/server';
import { can, checkRateLimit, PublishNewAgreementSchema } from '@waims/types';
import { defaultPublishingAgreementStore } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

function readErrorMeta(err: unknown): { code: string; status: number } | null {
  if (typeof err === 'object' && err !== null && 'code' in err && 'status' in err) {
    const rec = err as { code: unknown; status: unknown };
    if (typeof rec.code === 'string' && typeof rec.status === 'number') {
      return { code: rec.code, status: rec.status };
    }
  }
  return null;
}

export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) return auth.response;
  if (!can(auth.user, 'admin.settings.manage') && !can(auth.user, 'admin.audit.view')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  return NextResponse.json({
    active: defaultPublishingAgreementStore.getActiveAgreement(),
    versions: defaultPublishingAgreementStore.listAgreementVersions(),
  });
}

export async function PUT(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 10, windowMs: 60_000, bucket: 'admin-agreement-put' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  if (!can(auth.user, 'admin.settings.manage')) {
    return NextResponse.json({ error: 'Forbidden: admin.settings.manage required' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = PublishNewAgreementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid publishing agreement payload' }, { status: 400 });
  }

  try {
    const agreement = await defaultPublishingAgreementStore.publishAgreementVersion(
      parsed.data,
      auth.user.id
    );
    return NextResponse.json({ agreement }, { status: 201 });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json({ error: 'Agreement version conflict', code: meta.code }, { status: meta.status });
    }
    return NextResponse.json({ error: 'Failed to publish agreement version' }, { status: 500 });
  }
}
