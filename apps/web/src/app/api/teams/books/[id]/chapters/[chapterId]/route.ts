import { NextRequest, NextResponse } from 'next/server';
import { defaultTeamBookEngine } from '@waims/db';
import {
  PatchTeamChapterRequestSchema,
  checkRateLimit,
  clientIp,
  toSafeErrorResponse
} from '@waims/types';
import { requireUser } from '../../../../../../../lib/api-auth';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * PATCH /api/teams/books/[id]/chapters/[chapterId]
 * Supports discriminated actions: 'assign' | 'update_work' | 'review'.
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; chapterId: string }> }
) {
  const rl = checkRateLimit(request, { limit: 40, windowMs: 60_000, bucket: 'team-books-write' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429, headers: NO_STORE });
  }

  const auth = requireUser(request);
  if ('response' in auth) return auth.response;

  try {
    const { id, chapterId } = await context.params;
    const body = await request.json();
    const parsed = PatchTeamChapterRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid chapter action payload',
          details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const result = await defaultTeamBookEngine.patchChapter(auth.user, id, chapterId, parsed.data, {
      ipAddress: clientIp(request)
    });

    return NextResponse.json({ success: true, ...result }, { status: 200, headers: NO_STORE });
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status, headers: NO_STORE });
  }
}
