import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, toSafeErrorResponse } from '@waims/types';
import { defaultTeamInviteEngine } from '@waims/db';
import { resolveTeamSession } from '../../../../../lib/team-auth';

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 30, windowMs: 60_000, bucket: 'teams-invites-revoke' });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Rate limit exceeded.' } },
      { status: 429, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const sp = new URL(request.url).searchParams;
  let institutionId = sp.get('institutionId') ?? '';
  if (!institutionId) {
    try {
      const body = (await request.json()) as Record<string, unknown>;
      if (typeof body?.institutionId === 'string') institutionId = body.institutionId;
    } catch {
      // Optional JSON body
    }
  }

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

  try {
    const { id } = await context.params;
    const revoked = defaultTeamInviteEngine.revokeInvite(session.user, institutionId, id, {
      ipAddress: session.ipAddress
    });
    return NextResponse.json(
      { success: true, data: revoked },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: { 'Cache-Control': 'no-store' } });
  }
}
