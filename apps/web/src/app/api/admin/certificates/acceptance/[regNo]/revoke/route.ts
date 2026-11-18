import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, RevokeAcceptanceCertificateSchema } from '@waims/types';
import { defaultAcceptanceCertificateStore } from '@waims/db';
import { requireUser } from '../../../../../../../lib/api-auth';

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
  context: { params: Promise<{ regNo: string }> }
) {
  const rate = checkRateLimit(req, { limit: 20, windowMs: 60_000, bucket: 'admin-acceptance-revoke' });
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

  const parsed = RevokeAcceptanceCertificateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Revocation reason is required' }, { status: 400 });
  }

  const { regNo } = await context.params;
  try {
    const certificate = await defaultAcceptanceCertificateStore.revoke(regNo, parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
    });
    return NextResponse.json({ certificate });
  } catch (err) {
    const meta = readErrorMeta(err);
    if (meta) {
      return NextResponse.json({ error: 'Revocation failed', code: meta.code }, { status: meta.status });
    }
    return NextResponse.json({ error: 'Failed to revoke certificate' }, { status: 500 });
  }
}
