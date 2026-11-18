import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, toSafeErrorResponse } from '@waims/types';
import { defaultTeamInviteEngine } from '@waims/db';
import { resolveTeamSession } from '../../../../../lib/team-auth';

export async function POST(request: NextRequest) {
  const rl = checkRateLimit(request, { limit: 10, windowMs: 60_000, bucket: 'teams-invites-bulk-csv' });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Bulk invite rate limit exceeded.' } },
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

    const result = await defaultTeamInviteEngine.importBulkCsv(
      session.user,
      body as Parameters<typeof defaultTeamInviteEngine.importBulkCsv>[1],
      { ipAddress: session.ipAddress }
    );

    return NextResponse.json(
      {
        success: true,
        preview: result.preview,
        sentCount: result.sentCount,
        invites: result.invites.map((i) => i.invite)
      },
      {
        status: result.sentCount > 0 ? 201 : 200,
        headers: { 'Cache-Control': 'no-store' }
      }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: { 'Cache-Control': 'no-store' } });
  }
}
