import { NextRequest, NextResponse } from 'next/server';
import { defaultTeamBookEngine } from '@waims/db';
import { checkRateLimit, toSafeErrorResponse } from '@waims/types';
import { requireUser } from '../../../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * GET /api/teams/books/[id]/progress
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 60, windowMs: 60_000, bucket: 'team-books-read' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { id } = await context.params;
    const progress = defaultTeamBookEngine.getProgress(auth.user, id);
    return NextResponse.json({ success: true, progress }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
