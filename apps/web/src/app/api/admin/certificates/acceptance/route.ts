import { NextRequest, NextResponse } from 'next/server';
import { can, checkRateLimit, IssueAcceptanceCertificateSchema } from '@waims/types';
import { defaultAcceptanceCertificateStore } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 30, windowMs: 60_000, bucket: 'admin-acceptance-issue' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;

  const allowed =
    can(auth.user, 'editorial.assign') ||
    can(auth.user, 'editorial.review.senior') ||
    auth.user.role === 'admin' ||
    auth.user.role === 'super_admin';
  if (!allowed) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = IssueAcceptanceCertificateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid acceptance certificate payload' }, { status: 400 });
  }

  const certificate = await defaultAcceptanceCertificateStore.issueOnApproval(parsed.data, {
    id: auth.user.id,
    role: auth.user.role,
  });
  return NextResponse.json({ certificate }, { status: 201 });
}
