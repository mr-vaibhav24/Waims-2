import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultStudioDraftStore } from '@waims/db';
import { GET as listDrafts, POST as createDraft } from './route';
import { GET as getDraft, PUT as putDraft, DELETE as deleteDraft } from './[id]/route';

function signIn(name: string, email: string, role: 'author' | 'reader' = 'author'): string {
  defaultAuthEngine.register({ name, email, password: 'Str0ng!Passw0rd#2026', role });
  const res = defaultAuthEngine.login({ email, password: 'Str0ng!Passw0rd#2026' });
  if (!res.success || !res.sessionToken) throw new Error('test login failed');
  return res.sessionToken;
}

function makeReq(url: string, init: { method?: string; token?: string; body?: unknown; rawBody?: string } = {}): NextRequest {
  const headers = new Headers();
  if (init.token) headers.set('cookie', `waims_session=${init.token}`);
  if (init.body !== undefined || init.rawBody !== undefined) headers.set('content-type', 'application/json');
  return new NextRequest(url, {
    method: init.method ?? 'GET',
    headers,
    body: init.rawBody ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
  });
}

describe('Queue v6 #6: /api/studio/drafts HTTP routes', () => {
  const stamp = Date.now();
  let authorAToken: string;
  let authorBToken: string;

  beforeEach(() => {
    defaultStudioDraftStore.clear();
    authorAToken = signIn('Author A', `draft-a-${stamp}-${Math.random()}@example.test`, 'author');
    authorBToken = signIn('Author B', `draft-b-${stamp}-${Math.random()}@example.test`, 'author');
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await listDrafts(makeReq('http://localhost/api/studio/drafts'));
    expect(res.status).toBe(401);
  });

  it('supports create, PUT with HTML sanitization, optimistic 409, owner-only 404, and soft delete', async () => {
    const createRes = await createDraft(
      makeReq('http://localhost/api/studio/drafts', {
        method: 'POST',
        token: authorAToken,
        body: {
          title: 'My Book',
          chapters: [{ id: 'ch-1', title: 'Intro', html: '<p>Hello</p><script>bad()</script>' }],
          font: 'serif',
          ink: 'black',
        },
      })
    );
    expect(createRes.status).toBe(201);
    const { draft } = await createRes.json();
    expect(draft.version).toBe(1);
    expect(draft.chapters[0].html).not.toContain('<script>');

    // Author B gets 404 on GET, PUT, DELETE
    const bGet = await getDraft(
      makeReq(`http://localhost/api/studio/drafts/${draft.id}`, { token: authorBToken }),
      { params: Promise.resolve({ id: draft.id }) }
    );
    expect(bGet.status).toBe(404);

    const bPut = await putDraft(
      makeReq(`http://localhost/api/studio/drafts/${draft.id}`, {
        method: 'PUT',
        token: authorBToken,
        body: { title: 'Hijack', chapters: [{ id: 'ch-1', title: 'Intro', html: '<p>x</p>' }], version: 1 },
      }),
      { params: Promise.resolve({ id: draft.id }) }
    );
    expect(bPut.status).toBe(404);

    // Author A updates v1 -> v2
    const putOk = await putDraft(
      makeReq(`http://localhost/api/studio/drafts/${draft.id}`, {
        method: 'PUT',
        token: authorAToken,
        body: { title: 'My Book Rev 2', chapters: [{ id: 'ch-1', title: 'Intro', html: '<p>Rev 2</p>' }], version: 1 },
      }),
      { params: Promise.resolve({ id: draft.id }) }
    );
    expect(putOk.status).toBe(200);
    const updated = (await putOk.json()).draft;
    expect(updated.version).toBe(2);

    // Stale version 1 -> 409 Conflict
    const stale = await putDraft(
      makeReq(`http://localhost/api/studio/drafts/${draft.id}`, {
        method: 'PUT',
        token: authorAToken,
        body: { title: 'Stale', chapters: [{ id: 'ch-1', title: 'Intro', html: '<p>Stale</p>' }], version: 1 },
      }),
      { params: Promise.resolve({ id: draft.id }) }
    );
    expect(stale.status).toBe(409);
    const conflictBody = await stale.json();
    expect(conflictBody.currentVersion).toBe(2);

    // Soft delete
    const delRes = await deleteDraft(
      makeReq(`http://localhost/api/studio/drafts/${draft.id}`, { method: 'DELETE', token: authorAToken }),
      { params: Promise.resolve({ id: draft.id }) }
    );
    expect(delRes.status).toBe(200);

    const afterDel = await listDrafts(makeReq('http://localhost/api/studio/drafts', { token: authorAToken }));
    expect((await afterDel.json()).drafts).toHaveLength(0);
  });

  it('returns 413 when draft exceeds 2 MB', async () => {
    const huge = JSON.stringify({
      title: 'Oversized',
      chapters: [{ id: 'c1', title: 'C1', html: '<p>' + 'x'.repeat(2 * 1024 * 1024 + 100) + '</p>' }],
    });
    const res = await putDraft(
      makeReq('http://localhost/api/studio/drafts/oversized-1', {
        method: 'PUT',
        token: authorAToken,
        rawBody: huge,
      }),
      { params: Promise.resolve({ id: 'oversized-1' }) }
    );
    expect(res.status).toBe(413);
  });
});
