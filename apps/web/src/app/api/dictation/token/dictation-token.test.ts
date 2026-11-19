import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, verifyDictationToken } from '@waims/db';
import { POST } from './route';

describe('POST /api/dictation/token (P2-T31 Dictation Token Endpoint)', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const req = new NextRequest('http://localhost:3000/api/dictation/token', {
      method: 'POST',
      body: JSON.stringify({ projectId: 'project-1' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.success).toBe(false);
  });

  it('issues a valid signed token for authenticated authors', async () => {
    const email = `author_${Date.now()}@waims.internal`;
    defaultAuthEngine.register({
      name: 'Author One',
      email,
      password: 'Str0ng!Passw0rd#2026',
      role: 'author',
    });
    const loginRes = defaultAuthEngine.login({
      email,
      password: 'Str0ng!Passw0rd#2026',
    });
    expect(loginRes.success).toBe(true);
    expect(loginRes.sessionToken).toBeDefined();

    const req = new NextRequest('http://localhost:3000/api/dictation/token', {
      method: 'POST',
      headers: {
        cookie: `waims_session=${loginRes.sessionToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ projectId: 'book-proj-42' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.success).toBe(true);
    expect(body.token).toBeDefined();
    expect(body.wsUrl).toBeDefined();
    expect(body.projectId).toBe('book-proj-42');

    // Verify token cryptographic signature
    const verified = verifyDictationToken(body.token);
    expect(verified.valid).toBe(true);
    expect(verified.projectId).toBe('book-proj-42');
  });
});
