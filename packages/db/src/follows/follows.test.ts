import { describe, it, expect, beforeEach } from 'vitest';
import { defaultFollowStore, FollowError } from './store';

describe('P1-T10-S4 Follow Store', () => {
  beforeEach(() => {
    defaultFollowStore.clear();
  });

  it('allows following an author and is idempotent', () => {
    const res1 = defaultFollowStore.follow('user-1', 'author-10', 'author');
    expect(res1.followed).toBe(true);
    expect(res1.isNew).toBe(true);
    expect(res1.record.targetId).toBe('author-10');

    // Idempotent duplicate follow
    const res2 = defaultFollowStore.follow('user-1', 'author-10', 'author');
    expect(res2.followed).toBe(true);
    expect(res2.isNew).toBe(false);
    expect(res2.record.id).toBe(res1.record.id);

    expect(defaultFollowStore.isFollowing('user-1', 'author-10')).toBe(true);
    expect(defaultFollowStore.getFollowerCount('author-10')).toBe(1);
    expect(defaultFollowStore.getFollowingCount('user-1')).toBe(1);
  });

  it('prevents users from following themselves', () => {
    expect(() => defaultFollowStore.follow('user-same', 'user-same')).toThrow(FollowError);
    try {
      defaultFollowStore.follow('user-same', 'user-same');
    } catch (err: any) {
      expect(err.code).toBe('CANNOT_FOLLOW_SELF');
      expect(err.status).toBe(400);
    }
  });

  it('allows unfollowing and is idempotent', () => {
    defaultFollowStore.follow('user-1', 'author-10', 'author');
    expect(defaultFollowStore.isFollowing('user-1', 'author-10')).toBe(true);

    const unfollow1 = defaultFollowStore.unfollow('user-1', 'author-10');
    expect(unfollow1.unfollowed).toBe(true);
    expect(unfollow1.wasFollowing).toBe(true);
    expect(defaultFollowStore.isFollowing('user-1', 'author-10')).toBe(false);
    expect(defaultFollowStore.getFollowerCount('author-10')).toBe(0);

    // Idempotent duplicate unfollow
    const unfollow2 = defaultFollowStore.unfollow('user-1', 'author-10');
    expect(unfollow2.unfollowed).toBe(true);
    expect(unfollow2.wasFollowing).toBe(false);
  });

  it('supports following institutions', () => {
    defaultFollowStore.follow('user-2', 'inst-iitd', 'institution');
    expect(defaultFollowStore.isFollowing('user-2', 'inst-iitd')).toBe(true);
    expect(defaultFollowStore.getFollowerCount('inst-iitd')).toBe(1);
  });

  it('lists followers and following with pagination', () => {
    defaultFollowStore.follow('user-1', 'author-10');
    defaultFollowStore.follow('user-2', 'author-10');
    defaultFollowStore.follow('user-3', 'author-10');

    const followers = defaultFollowStore.listFollowers('author-10', { page: 1, limit: 2 });
    expect(followers.total).toBe(3);
    expect(followers.items).toHaveLength(2);
    expect(followers.hasMore).toBe(true);

    const page2 = defaultFollowStore.listFollowers('author-10', { page: 2, limit: 2 });
    expect(page2.items).toHaveLength(1);
    expect(page2.hasMore).toBe(false);
  });
});
