import { NextRequest, NextResponse } from 'next/server';
import { defaultDataPrincipalRightsEngine } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

/**
 * GET /api/admin/dpdp/requests?status=&rightType=
 * Staff queue for inspecting Data Principal rights requests (Access, Correction, Erasure, Grievance).
 */
export async function GET(request: NextRequest) {
  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  if (auth.user.role !== 'admin' && auth.user.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden: staff access required' }, { status: 403 });
  }

  const sp = request.nextUrl.searchParams;
  const status = sp.get('status')?.trim() || undefined;
  const rightType = sp.get('rightType')?.trim() || undefined;

  const requests = defaultDataPrincipalRightsEngine.listAllRequests({ status, rightType });
  return NextResponse.json({
    requests,
    totalCount: requests.length,
  });
}
