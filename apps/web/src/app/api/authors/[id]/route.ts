import { NextRequest, NextResponse } from 'next/server';
import { defaultPageDataService } from '@waims/db';
import { checkRateLimit, toSafeErrorResponse } from '@waims/types';

/**
 * GET /api/authors/[id]
 * Read-only public author profile + published works + confirmed Qrate stats (P1-T10).
 * Never exposes email, phone, passwordHash, or internal role.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rl = checkRateLimit(request, { limit: 120, windowMs: 60_000, bucket: 'page-author-profile' });
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Too many requests.' }, { status: 429 });
  }

  try {
    const { id } = await context.params;
    const data = await defaultPageDataService.getPublicAuthorProfile(id);
    return NextResponse.json(
      { success: true, ...data },
      { status: 200, headers: { 'Cache-Control': 'public, max-age=60' } }
    );
  } catch (err) {
    const safe = toSafeErrorResponse(err);
    return NextResponse.json(safe.body, { status: safe.status });
  }
}
