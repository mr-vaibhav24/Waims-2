import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@waims/types';
import { defaultInstitutionEngine } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'admin-institutions-detail' });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.resetInSeconds) } }
    );
  }

  const auth = requireUser(req);
  if ('response' in auth) return auth.response;
  if (auth.user.role !== 'admin' && auth.user.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden: Admin privileges required' }, { status: 403 });
  }

  const { id } = await params;
  const detail = defaultInstitutionEngine.getInstitutionDetail(id);
  if (!detail) {
    return NextResponse.json({ error: 'Institution not found' }, { status: 404 });
  }

  return NextResponse.json(detail);
}
