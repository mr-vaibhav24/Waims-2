import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine } from '@waims/db';
import { POST } from './route';

const MINIMAL_PNG_B64 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]).toString('base64');

function signIn(email: string): string {
  defaultAuthEngine.register({ name: 'Hindi Author', email, password: 'Str0ng!Passw0rd#2026', role: 'author' });
  const res = defaultAuthEngine.login({ email, password: 'Str0ng!Passw0rd#2026' });
  if (!res.success || !res.sessionToken) throw new Error('test login failed');
  return res.sessionToken;
}

describe('Queue v6 #10: POST /api/studio/handwriting/recognize', () => {
  let token: string;

  beforeEach(() => {
    token = signIn(`hw-${Date.now()}-${Math.random()}@example.test`);
  });

  it('requires authentication (401) and rejects non-PNG payloads (400)', async () => {
    const unauth = await POST(
      new NextRequest('http://localhost/api/studio/handwriting/recognize', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ imageBase64: MINIMAL_PNG_B64, lang: 'hi' }),
      })
    );
    expect(unauth.status).toBe(401);

    const badImg = await POST(
      new NextRequest('http://localhost/api/studio/handwriting/recognize', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: `waims_session=${token}` },
        body: JSON.stringify({
          imageBase64: Buffer.from('not-a-png-file-payload').toString('base64'),
          lang: 'hi',
        }),
      })
    );
    expect(badImg.status).toBe(400);
  });

  it('fails closed with 503 when worker is unreachable (never invents text)', async () => {
    const prev = process.env.WORKER_URL;
    process.env.WORKER_URL = 'http://127.0.0.1:1';
    try {
      const res = await POST(
        new NextRequest('http://localhost/api/studio/handwriting/recognize', {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: `waims_session=${token}` },
          body: JSON.stringify({ imageBase64: MINIMAL_PNG_B64, lang: 'hi' }),
        })
      );
      expect(res.status).toBe(503);
    } finally {
      if (prev === undefined) delete process.env.WORKER_URL;
      else process.env.WORKER_URL = prev;
    }
  });
});
