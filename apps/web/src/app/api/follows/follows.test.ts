import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultFollowStore, defaultAuthEngine } from '@waims/db';
import { GET as getFollows, POST as postFollows, DELETE as deleteFollows } from './route';
import { GET as getAuthorFollow, POST as postAuthorFollow } from '../authors/[id]/follow/route';
import { GET as getInstFollow, POST as postInstFollow } from '../institutions/[id]/follow/route';

describe('Follow API Routes (S10 / P1-T10-S4)', () => {
  let userCookie = '';
  let userId = '';

  beforeEach(() => {
    defaultFollowStore.clear();

    const email = `follower-${Date.now()}@waims.internal`;
    const reg = defaultAuthEngine.register({
      name: 'Active Reader',
      email,
      password: 'Str0ng!Passw0rd#2026',
      role: 'reader',
    });
    userId = reg.user.id;

    const login = defaultAuthEngine.login({
      email,
      password: 'Str0ng!Passw0rd#2026',
    });
    if (login.success && login.sessionToken) {
      userCookie = `waims_session=${login.sessionToken}`;
    }
  });

  function makeReq(url: string, method: string, body?: unknown, cookie?: string): NextRequest {
    const headers = new Headers();
    if (body !== undefined) headers.set('content-type', 'application/json');
    if (cookie) headers.set('cookie', cookie);
    return new NextRequest(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  it('GET /api/follows returns honest zero count and false when unauthenticated', async () => {
    const res = await getFollows(makeReq('http://localhost:3000/api/follows?targetId=author-99', 'GET'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.targetId).toBe('author-99');
    expect(data.isFollowing).toBe(false);
    expect(data.followerCount).toBe(0);
  });

  it('POST /api/follows rejects unauthenticated requests with 401', async () => {
    const res = await postFollows(
      makeReq('http://localhost:3000/api/follows', 'POST', {
        targetId: 'author-99',
      })
    );
    expect(res.status).toBe(401);
  });

  it('POST /api/follows allows signed-in user to follow and is idempotent', async () => {
    // 1. Follow
    const res1 = await postFollows(
      makeReq(
        'http://localhost:3000/api/follows',
        'POST',
        { targetId: 'author-10', targetType: 'author' },
        userCookie
      )
    );
    expect(res1.status).toBe(200);
    const data1 = await res1.json();
    expect(data1.ok).toBe(true);
    expect(data1.isFollowing).toBe(true);
    expect(data1.followerCount).toBe(1);

    // 2. Duplicate follow (idempotent)
    const res2 = await postFollows(
      makeReq(
        'http://localhost:3000/api/follows',
        'POST',
        { targetId: 'author-10', targetType: 'author' },
        userCookie
      )
    );
    expect(res2.status).toBe(200);
    const data2 = await res2.json();
    expect(data2.isFollowing).toBe(true);
    expect(data2.followerCount).toBe(1);

    // 3. GET reflects authenticated status
    const getRes = await getFollows(
      makeReq('http://localhost:3000/api/follows?targetId=author-10', 'GET', undefined, userCookie)
    );
    const getData = await getRes.json();
    expect(getData.isFollowing).toBe(true);
    expect(getData.followerCount).toBe(1);
  });

  it('POST /api/follows rejects self-following with 400', async () => {
    const res = await postFollows(
      makeReq('http://localhost:3000/api/follows', 'POST', { targetId: userId }, userCookie)
    );
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toContain('themselves');
  });

  it('DELETE /api/follows unfollows cleanly and is idempotent', async () => {
    // Follow first
    await postFollows(
      makeReq('http://localhost:3000/api/follows', 'POST', { targetId: 'author-20' }, userCookie)
    );
    expect(defaultFollowStore.getFollowerCount('author-20')).toBe(1);

    // Unfollow
    const delRes1 = await deleteFollows(
      makeReq('http://localhost:3000/api/follows?targetId=author-20', 'DELETE', undefined, userCookie)
    );
    expect(delRes1.status).toBe(200);
    const delData1 = await delRes1.json();
    expect(delData1.isFollowing).toBe(false);
    expect(delData1.followerCount).toBe(0);

    // Repeated unfollow (idempotent)
    const delRes2 = await deleteFollows(
      makeReq('http://localhost:3000/api/follows?targetId=author-20', 'DELETE', undefined, userCookie)
    );
    expect(delRes2.status).toBe(200);
    const delData2 = await delRes2.json();
    expect(delData2.isFollowing).toBe(false);
    expect(delData2.followerCount).toBe(0);
  });

  it('GET & POST /api/authors/[id]/follow provides one-click toggle', async () => {
    // 1. Initial status
    const getRes = await getAuthorFollow(
      makeReq('http://localhost:3000/api/authors/dr-sharma/follow', 'GET', undefined, userCookie),
      { params: Promise.resolve({ id: 'dr-sharma' }) }
    );
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.isFollowing).toBe(false);
    expect(getData.followerCount).toBe(0);

    // 2. Toggle to follow
    const toggle1 = await postAuthorFollow(
      makeReq('http://localhost:3000/api/authors/dr-sharma/follow', 'POST', {}, userCookie),
      { params: Promise.resolve({ id: 'dr-sharma' }) }
    );
    expect(toggle1.status).toBe(200);
    const toggle1Data = await toggle1.json();
    expect(toggle1Data.isFollowing).toBe(true);
    expect(toggle1Data.followerCount).toBe(1);

    // 3. Toggle to unfollow
    const toggle2 = await postAuthorFollow(
      makeReq('http://localhost:3000/api/authors/dr-sharma/follow', 'POST', {}, userCookie),
      { params: Promise.resolve({ id: 'dr-sharma' }) }
    );
    expect(toggle2.status).toBe(200);
    const toggle2Data = await toggle2.json();
    expect(toggle2Data.isFollowing).toBe(false);
    expect(toggle2Data.followerCount).toBe(0);
  });

  it('GET & POST /api/institutions/[id]/follow toggles institution follow', async () => {
    const getRes = await getInstFollow(
      makeReq('http://localhost:3000/api/institutions/inst-iitd/follow', 'GET', undefined, userCookie),
      { params: Promise.resolve({ id: 'inst-iitd' }) }
    );
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.isFollowing).toBe(false);

    const toggle = await postInstFollow(
      makeReq('http://localhost:3000/api/institutions/inst-iitd/follow', 'POST', {}, userCookie),
      { params: Promise.resolve({ id: 'inst-iitd' }) }
    );
    expect(toggle.status).toBe(200);
    const data = await toggle.json();
    expect(data.isFollowing).toBe(true);
    expect(data.followerCount).toBe(1);
  });
});
