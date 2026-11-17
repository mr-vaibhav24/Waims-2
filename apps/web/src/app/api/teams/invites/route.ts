import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  TeamInviteStatusSchema,
  toSafeErrorResponse
} from '@waims/types';
import { defaultTeamInviteEngine } from '@waims/db';
import { resolveTeamSession } from '../../../../lib/team-auth';

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'teams-invites-list' });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Rate limit exceeded.' } },
      { status: 429, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const sp = new URL(request.url).searchParams;
  const institutionId = sp.get('institutionId') ?? '';
  if (!institutionId) {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: 'institutionId query parameter is required.' } },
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

  const rawStatus = sp.get('status');
  let statusFilter;
  if (rawStatus) {
    const parsed = TeamInviteStatusSchema.safeParse(rawStatus);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid status filter.' } },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    statusFilter = parsed.data;
  }

  try {
    const invites = defaultTeamInviteEngine.listInvites(session.user, institutionId, statusFilter);
    return NextResponse.json(
      { success: true, data: invites },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: { 'Cache-Control': 'no-store' } });
  }
}

export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 30, windowMs: 60_000, bucket: 'teams-invites-create' });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Invite rate limit exceeded.' } },
      { status: 429, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const institutionId = typeof body?.institutionId === 'string' ? body.institutionId : undefined;

    const session = resolveTeamSession(request, institutionId);
    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Valid session required.' } },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const result = await defaultTeamInviteEngine.createInvite(
      session.user,
      body as Parameters<typeof defaultTeamInviteEngine.createInvite>[1],
      { ipAddress: session.ipAddress }
    );

    return NextResponse.json(
      {
        success: true,
        data: result.invite,
        inviteUrl: result.inviteUrl
      },
      {
        status: 201,
        headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' }
      }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: { 'Cache-Control': 'no-store' } });
  }
}
