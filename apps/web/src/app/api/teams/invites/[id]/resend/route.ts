import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, toSafeErrorResponse } from '@waims/types';
import { defaultTeamInviteEngine } from '@waims/db';
import { resolveTeamSession } from '../../../../../../lib/team-auth';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 20, windowMs: 60_000, bucket: 'teams-invites-resend' });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Rate limit exceeded.' } },
      { status: 429, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const institutionId = typeof body?.institutionId === 'string' ? body.institutionId : '';
    if (!institutionId) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'institutionId is required.' } },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const session = resolveTeamSession(request, institutionId);
    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Valid session required.' } },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const { id } = await context.params;
    const resent = await defaultTeamInviteEngine.resendInvite(session.user, institutionId, id, {
      ipAddress: session.ipAddress
    });

    return NextResponse.json(
      { success: true, data: resent.invite, inviteUrl: resent.inviteUrl },
      { status: 200, headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: { 'Cache-Control': 'no-store' } });
  }
}
