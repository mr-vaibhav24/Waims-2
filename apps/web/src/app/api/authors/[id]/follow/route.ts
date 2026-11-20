import { checkRateLimit } from '@waims/types';
import { NextRequest, NextResponse } from 'next/server';
import { defaultFollowStore, defaultAuthEngine, logAuditEvent } from '@waims/db';
import { requireUser } from '../../../../../lib/api-auth';

/**
 * GET /api/authors/[id]/follow
 * Check follow status and count for an author.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const authorId = id.trim();

  const token = request.cookies.get('waims_session')?.value;
  const session = token ? defaultAuthEngine.validateSession(token) : null;
  const currentUserId = session?.user?.id || null;

  const isFollowing = defaultFollowStore.isFollowing(currentUserId, authorId);
  const followerCount = defaultFollowStore.getFollowerCount(authorId);

  return NextResponse.json({
    targetId: authorId,
    targetType: 'author',
    isFollowing,
    followerCount,
  });
}

/**
 * POST /api/authors/[id]/follow
 * Follow, unfollow, or toggle follow for an author.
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
  const authorId = id.trim();

  if (auth.user.id === authorId) {
    return NextResponse.json({ error: 'Cannot follow yourself' }, { status: 400 });
  }

  let action: 'follow' | 'unfollow' | 'toggle' = 'toggle';
  try {
    const body = await request.json();
    if (body?.action && ['follow', 'unfollow', 'toggle'].includes(body.action)) {
      action = body.action;
    }
  } catch {
    // defaults to toggle
  }

  const isCurrentlyFollowing = defaultFollowStore.isFollowing(auth.user.id, authorId);

  if (action === 'unfollow' || (action === 'toggle' && isCurrentlyFollowing)) {
    defaultFollowStore.unfollow(auth.user.id, authorId);
    logAuditEvent({
      userId: auth.user.id,
      action: 'author_unfollowed',
      resourceType: 'author',
      resourceId: authorId,
    });
  } else {
    defaultFollowStore.follow(auth.user.id, authorId, 'author');
    logAuditEvent({
      userId: auth.user.id,
      action: 'author_followed',
      resourceType: 'author',
      resourceId: authorId,
      details: { targetType: 'author' },
    });
  }

  const isFollowing = defaultFollowStore.isFollowing(auth.user.id, authorId);
  const followerCount = defaultFollowStore.getFollowerCount(authorId);

  return NextResponse.json({
    ok: true,
    isFollowing,
    followerCount,
  });
}
