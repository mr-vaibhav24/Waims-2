import crypto from 'node:crypto';
import type {
  FollowRecord,
  FollowTargetType,
  FollowsListResponse,
} from '@waims/types';

export class FollowError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'FollowError';
    this.code = code;
    this.status = status;
  }
}

export class FollowStore {
  // Key format: `${followerId}::${targetId}`
  private follows = new Map<string, FollowRecord>();

  private makeKey(followerId: string, targetId: string): string {
    return `${followerId}::${targetId}`;
  }

  public follow(
    followerId: string,
    targetId: string,
    targetType: FollowTargetType = 'author'
  ): { followed: boolean; isNew: boolean; record: FollowRecord } {
    if (!followerId || !targetId) {
      throw new FollowError('INVALID_INPUT', 'followerId and targetId are required', 400);
    }
    if (followerId === targetId) {
      throw new FollowError('CANNOT_FOLLOW_SELF', 'Users cannot follow themselves', 400);
    }

    const key = this.makeKey(followerId, targetId);
    const existing = this.follows.get(key);
    if (existing) {
      return { followed: true, isNew: false, record: existing };
    }

    const record: FollowRecord = {
      id: crypto.randomUUID(),
      followerId,
      targetId,
      targetType,
      followedAt: new Date().toISOString(),
    };

    this.follows.set(key, record);
    return { followed: true, isNew: true, record };
  }

  public unfollow(
    followerId: string,
    targetId: string
  ): { unfollowed: boolean; wasFollowing: boolean } {
    if (!followerId || !targetId) {
      throw new FollowError('INVALID_INPUT', 'followerId and targetId are required', 400);
    }

    const key = this.makeKey(followerId, targetId);
    const existing = this.follows.get(key);
    if (!existing) {
      return { unfollowed: true, wasFollowing: false };
    }

    this.follows.delete(key);
    return { unfollowed: true, wasFollowing: true };
  }

  public isFollowing(followerId?: string | null, targetId?: string): boolean {
    if (!followerId || !targetId) return false;
    return this.follows.has(this.makeKey(followerId, targetId));
  }

  public getFollowerCount(targetId: string): number {
    if (!targetId) return 0;
    let count = 0;
    for (const record of this.follows.values()) {
      if (record.targetId === targetId) {
        count++;
      }
    }
    return count;
  }

  public getFollowingCount(followerId: string): number {
    if (!followerId) return 0;
    let count = 0;
    for (const record of this.follows.values()) {
      if (record.followerId === followerId) {
        count++;
      }
    }
    return count;
  }

  public listFollowers(
    targetId: string,
    options: { page?: number; limit?: number } = {}
  ): FollowsListResponse {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 20));

    const matches: FollowRecord[] = [];
    for (const record of this.follows.values()) {
      if (record.targetId === targetId) {
        matches.push(record);
      }
    }

    matches.sort((a, b) => b.followedAt.localeCompare(a.followedAt));
    const total = matches.length;
    const start = (page - 1) * limit;
    const items = matches.slice(start, start + limit);

    return {
      items,
      total,
      page,
      limit,
      hasMore: start + items.length < total,
    };
  }

  public listFollowing(
    followerId: string,
    options: { page?: number; limit?: number } = {}
  ): FollowsListResponse {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 20));

    const matches: FollowRecord[] = [];
    for (const record of this.follows.values()) {
      if (record.followerId === followerId) {
        matches.push(record);
      }
    }

    matches.sort((a, b) => b.followedAt.localeCompare(a.followedAt));
    const total = matches.length;
    const start = (page - 1) * limit;
    const items = matches.slice(start, start + limit);

    return {
      items,
      total,
      page,
      limit,
      hasMore: start + items.length < total,
    };
  }

  public clear(): void {
    this.follows.clear();
  }
}

export const defaultFollowStore = new FollowStore();
