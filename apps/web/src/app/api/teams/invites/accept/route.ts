import { NextRequest, NextResponse } from 'next/server';
import {
  AcceptTeamInviteRequestSchema,
  checkRateLimit,
  toSafeErrorResponse
} from '@waims/types';
import { defaultTeamInviteEngine } from '@waims/db';
import { resolveTeamSession } from '../../../../../lib/team-auth';

export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 15, windowMs: 60_000, bucket: 'teams-invites-accept' });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Rate limit exceeded.' } },
      { status: 429, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const session = resolveTeamSession(request);
  if (!session) {
    return NextResponse.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Sign in with your invited email to accept.' } },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const body = await request.json();
    const parsed = AcceptTeamInviteRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues.map((i) => i.message).join('; ')
          }
        },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const accepted = defaultTeamInviteEngine.acceptInvite(
      parsed.data.token,
      {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name
      },
      { ipAddress: session.ipAddress }
    );

    return NextResponse.json(
      { success: true, data: accepted },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: { 'Cache-Control': 'no-store' } });
  }
}
