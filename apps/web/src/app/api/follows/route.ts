import { NextRequest, NextResponse } from 'next/server';
import { defaultFollowStore, defaultAuthEngine, logAuditEvent } from '@waims/db';
import { FollowActionInputSchema, checkRateLimit } from '@waims/types';
import { requireUser } from '../../../lib/api-auth';

/**
 * GET /api/follows?targetId=<id>
 * Returns follower count and whether the currently authenticated user is following targetId.
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const targetId = sp.get('targetId')?.trim();
  if (!targetId) {
    return NextResponse.json({ error: 'targetId query parameter is required' }, { status: 400 });
  }

  const token = request.cookies.get('waims_session')?.value;
  const session = token ? defaultAuthEngine.validateSession(token) : null;
  const currentUserId = session?.user?.id || null;

  const isFollowing = defaultFollowStore.isFollowing(currentUserId, targetId);
  const followerCount = defaultFollowStore.getFollowerCount(targetId);

  return NextResponse.json({
    targetId,
    isFollowing,
    followerCount,
  });
}

/**
 * POST /api/follows
 * Follow an author or institution (idempotent, signed-in only).
 */
export async function POST(request: NextRequest) {
  const auth = requireUser(request);
  if ('response' in auth) return auth.response;
  if (!checkRateLimit(`follow:${auth.user.id}`, { limit: 30, windowMs: 60_000, bucket: 'follows' }).allowed) return NextResponse.json({ error: 'Too many requests. Please slow down.' }, { status: 429 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = FollowActionInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid request', details: parsed.error.issues },
      { status: 400 }
    );
  }

  const { targetId, targetType } = parsed.data;

  try {
    const outcome = defaultFollowStore.follow(auth.user.id, targetId, targetType);
    const followerCount = defaultFollowStore.getFollowerCount(targetId);

    if (outcome.isNew) {
      logAuditEvent({
        userId: auth.user.id,
        action: targetType === 'institution' ? 'institution_followed' : 'author_followed',
        resourceType: targetType,
        resourceId: targetId,
        details: { targetType },
      });
    }

    return NextResponse.json({
      ok: true,
      isFollowing: true,
      followerCount,
      record: outcome.record,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.code && typeof err.message === 'string' ? err.message : 'Failed to follow target' },
      { status: typeof err?.status === 'number' && err.status < 500 ? err.status : 400 }
    );
  }
}

/**
 * DELETE /api/follows
 * Unfollow an author or institution (idempotent, signed-in only).
 */
export async function DELETE(request: NextRequest) {
  const auth = requireUser(request);
  if ('response' in auth) return auth.response;
  if (!checkRateLimit(`follow:${auth.user.id}`, { limit: 30, windowMs: 60_000, bucket: 'follows' }).allowed) return NextResponse.json({ error: 'Too many requests. Please slow down.' }, { status: 429 });

  let targetId: string | null = request.nextUrl.searchParams.get('targetId')?.trim() || null;

  if (!targetId) {
    try {
      const body = await request.json();
      if (body && typeof body.targetId === 'string') {
        targetId = body.targetId.trim();
      }
    } catch {
      // searchParams fallback
    }
  }

  if (!targetId) {
    return NextResponse.json({ error: 'targetId is required' }, { status: 400 });
  }

  const outcome = defaultFollowStore.unfollow(auth.user.id, targetId);
  const followerCount = defaultFollowStore.getFollowerCount(targetId);

  if (outcome.wasFollowing) {
    logAuditEvent({
      userId: auth.user.id,
      action: 'author_unfollowed',
      resourceType: 'author',
      resourceId: targetId,
    });
  }

  return NextResponse.json({
    ok: true,
    isFollowing: false,
    followerCount,
  });
}
