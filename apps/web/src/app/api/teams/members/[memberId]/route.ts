import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, toSafeErrorResponse } from '@waims/types';
import { defaultTeamInviteEngine } from '@waims/db';
import { resolveTeamSession } from '../../../../../lib/team-auth';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ memberId: string }> }
) {
  const rl = checkRateLimit(request, { limit: 30, windowMs: 60_000, bucket: 'teams-members-update' });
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

    const { memberId } = await context.params;
    const updated = defaultTeamInviteEngine.updateMember(
      session.user,
      institutionId,
      memberId,
      {
        role: body.role as 'member' | 'reviewer' | 'institution_admin' | undefined,
        department: typeof body.department === 'string' ? body.department : undefined
      },
      { ipAddress: session.ipAddress }
    );

    return NextResponse.json(
      { success: true, data: updated },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: { 'Cache-Control': 'no-store' } });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ memberId: string }> }
) {
  const rl = checkRateLimit(request, { limit: 30, windowMs: 60_000, bucket: 'teams-members-deactivate' });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Rate limit exceeded.' } },
      { status: 429, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const sp = new URL(request.url).searchParams;
  let institutionId = sp.get('institutionId') ?? '';
  let reason: string | undefined;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    if (!institutionId && typeof body?.institutionId === 'string') institutionId = body.institutionId;
    if (typeof body?.reason === 'string') reason = body.reason;
  } catch {
    // Optional JSON body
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
    const { memberId } = await context.params;
    const deactivated = defaultTeamInviteEngine.deactivateMember(
      session.user,
      institutionId,
      memberId,
      reason,
      { ipAddress: session.ipAddress }
    );

    return NextResponse.json(
      { success: true, data: deactivated },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: { 'Cache-Control': 'no-store' } });
  }
}
