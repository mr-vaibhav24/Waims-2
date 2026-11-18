import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultManuscriptUploadStore } from '@waims/db';
import { GET as listManuscripts, POST as uploadManuscript } from './route';
import { GET as getManuscript } from './[id]/route';
import { POST as requestReview } from './[id]/request-review/route';

function signIn(
  name: string,
  email: string,
  role: 'author' | 'reader' | 'admin'
): { token: string; userId: string } {
  const { user } = defaultAuthEngine.register({
    name,
    email,
    password: 'Str0ng!Passw0rd#2026',
    role,
  });
  const res = defaultAuthEngine.login({ email, password: 'Str0ng!Passw0rd#2026' });
  if (!res.success || !res.sessionToken) throw new Error('login failed');
  return { token: res.sessionToken, userId: user.id };
}

function makeReq(
  url: string,
  init: { method?: string; token?: string; body?: unknown } = {}
): NextRequest {
  const headers = new Headers();
  if (init.token) headers.set('cookie', `waims_session=${init.token}`);
  if (init.body !== undefined) headers.set('content-type', 'application/json');
  return new NextRequest(url, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

describe('P2-T28 Manuscript Upload & Originality Checks HTTP API', () => {
  beforeEach(() => {
    defaultManuscriptUploadStore.clear();
  });

  it('converts manuscripts into sanitized chapters, flags ISBNs, requires declaration on submit, and enforces A01 404 isolation', async () => {
    const s = `${Date.now()}-${Math.random()}`;
    const authorA = signIn('Author A', `ms-a-${s}@example.test`, 'author');
    const authorB = signIn('Author B', `ms-b-${s}@example.test`, 'author');
    const reader = signIn('Reader', `ms-r-${s}@example.test`, 'reader');

    // Reader cannot upload manuscripts -> 403
    const readerBlocked = await uploadManuscript(
      makeReq('http://localhost/api/studio/manuscripts', {
        method: 'POST',
        token: reader.token,
        body: {
          filename: 'book.txt',
          contentBase64: Buffer.from('Chapter 1\nHello').toString('base64'),
        },
      })
    );
    expect(readerBlocked.status).toBe(403);

    // Author A uploads manuscript containing an existing ISBN-13 -> converted + flagged!
    const docxHeaderAndText = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x03, 0x04]),
      Buffer.from(
        '<w:t>Chapter 1: Intro</w:t><w:t>\nPreviously printed ISBN-13: 978-0-306-40615-7 in 2024.</w:t>'
      ),
    ]);

    const uploadRes = await uploadManuscript(
      makeReq('http://localhost/api/studio/manuscripts', {
        method: 'POST',
        token: authorA.token,
        body: {
          filename: 'previously-published.docx',
          contentBase64: docxHeaderAndText.toString('base64'),
          title: 'My Manuscript',
        },
      })
    );
    expect(uploadRes.status).toBe(201);
    const { manuscript } = await uploadRes.json();
    expect(manuscript.hasAlreadyPublishedFlag).toBe(true);
    expect(manuscript.detectedIsbns).toHaveLength(1);
    expect(manuscript.chapters.length).toBeGreaterThanOrEqual(1);

    // Author B gets 404 on Author A's manuscript
    const peek = await getManuscript(
      makeReq(`http://localhost/api/studio/manuscripts/${manuscript.id}`, { token: authorB.token }),
      { params: Promise.resolve({ id: manuscript.id }) }
    );
    expect(peek.status).toBe(404);

    // Request review WITHOUT declarationAccepted=true -> 400 DECLARATION_REQUIRED
    const noDecl = await requestReview(
      makeReq(`http://localhost/api/studio/manuscripts/${manuscript.id}/request-review`, {
        method: 'POST',
        token: authorA.token,
        body: { declarationAccepted: false },
      }),
      { params: Promise.resolve({ id: manuscript.id }) }
    );
    expect(noDecl.status).toBe(400);

    // Request review WITH declarationAccepted=true -> 200 + similarity check + declaration record
    const withDecl = await requestReview(
      makeReq(`http://localhost/api/studio/manuscripts/${manuscript.id}/request-review`, {
        method: 'POST',
        token: authorA.token,
        body: { declarationAccepted: true },
      }),
      { params: Promise.resolve({ id: manuscript.id }) }
    );
    expect(withDecl.status).toBe(200);
    const body = await withDecl.json();
    expect(body.manuscript.status).toBe('submitted_for_review');
    expect(body.manuscript.declaration.declarationVersion).toBeTruthy();
    expect(body.manuscript.similarityCheck.status).toBe('completed');

    const ownList = await listManuscripts(
      makeReq('http://localhost/api/studio/manuscripts', { token: authorA.token })
    );
    expect((await ownList.json()).manuscripts).toHaveLength(1);
  });
});
