import { describe, it, expect } from 'vitest';
import { defaultFollowStore } from '@waims/db';

describe('P1-T10-S4 / P1-T10-S5: Author Profile Follow Toggle & Tests', () => {
  it('manages follow state, self-follow prevention, and follower counts', () => {
    const authorId = 'author-prof-test-01';
    const followerId = 'user-reader-01';

    // Initial state
    expect(defaultFollowStore.isFollowing(followerId, authorId)).toBe(false);
    expect(defaultFollowStore.getFollowerCount(authorId)).toBe(0);

    // Follow author
    const res1 = defaultFollowStore.follow(followerId, authorId, 'author');
    expect(res1.followed).toBe(true);
    expect(res1.isNew).toBe(true);
    expect(defaultFollowStore.isFollowing(followerId, authorId)).toBe(true);
    expect(defaultFollowStore.getFollowerCount(authorId)).toBe(1);

    // Second follower
    defaultFollowStore.follow('user-reader-02', authorId, 'author');
    expect(defaultFollowStore.getFollowerCount(authorId)).toBe(2);

    // Unfollow
    const unfollowRes = defaultFollowStore.unfollow(followerId, authorId);
    expect(unfollowRes.unfollowed).toBe(true);
    expect(unfollowRes.wasFollowing).toBe(true);
    expect(defaultFollowStore.isFollowing(followerId, authorId)).toBe(false);
    expect(defaultFollowStore.getFollowerCount(authorId)).toBe(1);

    // Cannot follow self
    expect(() => {
      defaultFollowStore.follow(authorId, authorId, 'author');
    }).toThrow('Users cannot follow themselves');
  });
});
