import { checkRateLimit } from '@waims/types';
import { NextRequest, NextResponse } from 'next/server';
import { defaultFollowStore, defaultAuthEngine, logAuditEvent } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

/**
 * GET /api/institutions/[id]/follow
 * Check follow status and count for an institution.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const instId = id.trim();

  const token = request.cookies.get('waims_session')?.value;
  const session = token ? defaultAuthEngine.validateSession(token) : null;
  const currentUserId = session?.user?.id || null;

  const isFollowing = defaultFollowStore.isFollowing(currentUserId, instId);
  const followerCount = defaultFollowStore.getFollowerCount(instId);

  return NextResponse.json({
    targetId: instId,
    targetType: 'institution',
    isFollowing,
    followerCount,
  });
}

/**
 * POST /api/institutions/[id]/follow
 * Follow, unfollow, or toggle follow for an institution.
 * Body (optional): { action?: "follow" | "unfollow" | "toggle" }
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = requireUser(request);
  if ('response' in auth) return auth.response;
  if (!checkRateLimit(`follow:${auth.user.id}`, { limit: 30, windowMs: 60_000, bucket: 'follows' }).allowed) return NextResponse.json({ error: 'Too many requests. Please slow down.' }, { status: 429 });

  const { id } = await context.params;
  const instId = id.trim();

  let action: 'follow' | 'unfollow' | 'toggle' = 'toggle';
  try {
    const body = await request.json();
    if (body?.action && ['follow', 'unfollow', 'toggle'].includes(body.action)) {
      action = body.action;
    }
  } catch {
    // defaults to toggle
  }

  const isCurrentlyFollowing = defaultFollowStore.isFollowing(auth.user.id, instId);

  if (action === 'unfollow' || (action === 'toggle' && isCurrentlyFollowing)) {
    defaultFollowStore.unfollow(auth.user.id, instId);
    logAuditEvent({
      userId: auth.user.id,
      action: 'institution_unfollowed',
      resourceType: 'institution',
      resourceId: instId,
    });
  } else {
    defaultFollowStore.follow(auth.user.id, instId, 'institution');
    logAuditEvent({
      userId: auth.user.id,
      action: 'institution_followed',
      resourceType: 'institution',
      resourceId: instId,
      details: { targetType: 'institution' },
    });
  }

  const isFollowing = defaultFollowStore.isFollowing(auth.user.id, instId);
  const followerCount = defaultFollowStore.getFollowerCount(instId);

  return NextResponse.json({
    ok: true,
    isFollowing,
    followerCount,
  });
}
