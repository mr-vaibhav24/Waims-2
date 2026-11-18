import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, UserRoleSchema } from '@waims/types';
import { defaultAuthEngine } from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const rate = checkRateLimit(req, { limit: 60, windowMs: 60_000, bucket: 'admin-users-list' });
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

  const sp = req.nextUrl.searchParams;
  const page = Number(sp.get('page') || 1) || 1;
  const pageSize = Number(sp.get('pageSize') || 20) || 20;
  const search = sp.get('q')?.trim() || undefined;
  const rawRole = sp.get('role')?.trim();
  const roleParsed = rawRole ? UserRoleSchema.safeParse(rawRole) : null;
  if (roleParsed && !roleParsed.success) {
    return NextResponse.json({ error: 'Invalid role filter' }, { status: 400 });
  }

  const result = defaultAuthEngine.listUsers({
    page,
    pageSize,
    role: roleParsed?.success ? roleParsed.data : undefined,
    search,
  });

  return NextResponse.json(result);
}
