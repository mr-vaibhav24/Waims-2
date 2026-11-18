import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  TeamMembersQuerySchema,
  toSafeErrorResponse
} from '@waims/types';
import { defaultTeamInviteEngine } from '@waims/db';
import { resolveTeamSession } from '../../../../lib/team-auth';

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'teams-members-list' });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Rate limit exceeded.' } },
      { status: 429, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const sp = new URL(request.url).searchParams;
  const parsed = TeamMembersQuerySchema.safeParse({
    institutionId: sp.get('institutionId') ?? '',
    q: sp.get('q') ?? undefined,
    role: sp.get('role') ?? undefined,
    status: sp.get('status') ?? undefined,
    department: sp.get('department') ?? undefined,
    page: sp.get('page') ?? undefined,
    limit: sp.get('limit') ?? undefined
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
        }
      },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const session = resolveTeamSession(request, parsed.data.institutionId);
  if (!session) {
    return NextResponse.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Valid session required.' } },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const result = defaultTeamInviteEngine.listMembers(session.user, parsed.data);
    return NextResponse.json(
      { success: true, ...result },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: { 'Cache-Control': 'no-store' } });
  }
}
