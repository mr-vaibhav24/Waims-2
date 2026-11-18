import { NextRequest, NextResponse } from 'next/server';
import { defaultPageDataService } from '@waims/db';
import { checkRateLimit, toSafeErrorResponse } from '@waims/types';
import { requireUser } from '../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * GET /api/admin/stats
 * RBAC-protected counts for the WAIMS staff panel dashboard (admin / super_admin only).
 */
export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'admin-stats-read' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const stats = await defaultPageDataService.getAdminDashboardStats(auth.user);
    return NextResponse.json({ success: true, stats }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
