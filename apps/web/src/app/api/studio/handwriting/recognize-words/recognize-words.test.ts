import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine } from '@waims/db';
import { POST as recognizeWords } from './route';
import { POST as transliterate } from '../transliterate/route';

// Valid minimal 1x1 PNG bytes (magic header + IHDR + IEND)
const VALID_PNG_B64 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
  0x44, 0xae, 0x42, 0x60, 0x82,
]).toString('base64');

function getAuthorCookie(): string {
  const email = `p2t27b-${Date.now()}-${Math.random().toString(36).slice(2)}@waims.test`;
  defaultAuthEngine.register({
    email,
    password: 'StrongPass123!',
    name: 'Pen Author',
    role: 'author',
  });
  const loginRes = defaultAuthEngine.login({ email, password: 'StrongPass123!' });
  if (!loginRes.sessionToken) {
    throw new Error('Expected sessionToken from login');
  }
  return `waims_session=${loginRes.sessionToken}`;
}

function makeReq(url: string, body: unknown, cookie?: string): NextRequest {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'x-forwarded-for': `10.77.${Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 200)}`,
  };
  if (cookie) headers.cookie = cookie;
  return new NextRequest(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

describe('P2-T27b Studio Handwriting Mixed-Language & Transliteration API', () => {
  const fetchSpy = vi.fn();

  beforeEach(() => {
    fetchSpy.mockReset();
    vi.stubGlobal('fetch', fetchSpy);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await recognizeWords(
      makeReq('http://localhost/api/studio/handwriting/recognize-words', {
        words: [{ id: 'w1', imageBase64: VALID_PNG_B64 }],
        langHint: 'auto',
      })
    );
    expect(res.status).toBe(401);

    const tRes = await transliterate(
      makeReq('http://localhost/api/studio/handwriting/transliterate', {
        text: 'jaipur',
        topK: 3,
      })
    );
    expect(tRes.status).toBe(401);
  });

  it('rejects non-PNG word payloads with 400 before calling the worker', async () => {
    const cookie = await getAuthorCookie();
    const res = await recognizeWords(
      makeReq(
        'http://localhost/api/studio/handwriting/recognize-words',
        {
          words: [{ id: 'w1', imageBase64: Buffer.from('not-a-png-file-at-all').toString('base64') }],
          langHint: 'auto',
        },
        cookie
      )
    );
    expect(res.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('returns mixed Hindi + English n-best candidates and zero-storage flag on 200', async () => {
    const cookie = await getAuthorCookie();
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          lineText: 'मैं यहाँ जाना चाहता हूँ in Jaipur',
          words: [
            {
              wordId: 'w1',
              best: 'मैं',
              script: 'hi',
              confidence: 0.94,
              candidates: [
                { text: 'मैं', script: 'hi', confidence: 0.94, source: 'indic-trocr-hi', dictionaryBoosted: false },
                { text: 'में', script: 'hi', confidence: 0.62, source: 'indic-trocr-hi', dictionaryBoosted: true },
              ],
              transliterationDevanagari: [],
            },
            {
              wordId: 'w7',
              best: 'Jaipur',
              script: 'en',
              confidence: 0.93,
              candidates: [
                { text: 'Jaipur', script: 'en', confidence: 0.93, source: 'trocr-base-handwritten-en', dictionaryBoosted: false },
              ],
              transliterationDevanagari: ['जयपुर'],
            },
          ],
          engine: 'indic-trocr-hi,trocr-base-handwritten-en',
          latencyMs: 142,
          stored: false,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const res = await recognizeWords(
      makeReq(
        'http://localhost/api/studio/handwriting/recognize-words',
        {
          words: [
            { id: 'w1', imageBase64: `data:image/png;base64,${VALID_PNG_B64}` },
            { id: 'w7', imageBase64: VALID_PNG_B64 },
          ],
          langHint: 'auto',
        },
        cookie
      )
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.lineText).toBe('मैं यहाँ जाना चाहता हूँ in Jaipur');
    expect(data.words).toHaveLength(2);
    expect(data.words[0].script).toBe('hi');
    expect(data.words[1].script).toBe('en');
    expect(data.words[1].transliterationDevanagari).toEqual(['जयपुर']);
    expect(data.stored).toBe(false);
  });

  it('fails closed with 503 when the worker or model is offline', async () => {
    const cookie = await getAuthorCookie();
    fetchSpy.mockRejectedValueOnce(new Error('ECONNREFUSED'));

    const res = await recognizeWords(
      makeReq(
        'http://localhost/api/studio/handwriting/recognize-words',
        {
          words: [{ id: 'w1', imageBase64: VALID_PNG_B64 }],
          langHint: 'auto',
        },
        cookie
      )
    );
    expect(res.status).toBe(503);
    const err = await res.json();
    expect(err.error).not.toContain('ECONNREFUSED');

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: 'IndicXlit unavailable' }), { status: 503 })
    );
    const tRes = await transliterate(
      makeReq(
        'http://localhost/api/studio/handwriting/transliterate',
        { text: 'namaste', topK: 3 },
        cookie
      )
    );
    expect(tRes.status).toBe(503);
  });
});
