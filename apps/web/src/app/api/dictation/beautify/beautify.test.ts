import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine } from '@waims/db';
import { POST } from './route';

describe('POST /api/dictation/beautify (P2-T32 Beautify HTTP API)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const req = new NextRequest('http://localhost:3000/api/dictation/beautify', {
      method: 'POST',
      body: JSON.stringify({ text: 'Some text to beautify' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.success).toBe(false);
  });

  it('validates request payload and rejects empty text with 400', async () => {
    const email = `author_b_${Date.now()}@waims.internal`;
    defaultAuthEngine.register({
      name: 'Author B',
      email,
      password: 'Str0ng!Passw0rd#2026',
      role: 'author',
    });
    const loginRes = defaultAuthEngine.login({
      email,
      password: 'Str0ng!Passw0rd#2026',
    });

    const req = new NextRequest('http://localhost:3000/api/dictation/beautify', {
      method: 'POST',
      headers: {
        cookie: `waims_session=${loginRes.sessionToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ text: '   ' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('forwards request to worker and returns edit-log suggestions', async () => {
    const email = `author_c_${Date.now()}@waims.internal`;
    defaultAuthEngine.register({
      name: 'Author C',
      email,
      password: 'Str0ng!Passw0rd#2026',
      role: 'author',
    });
    const loginRes = defaultAuthEngine.login({
      email,
      password: 'Str0ng!Passw0rd#2026',
    });

    // Mock worker fetch response
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        originalText: 'We investigate, um, the principles.',
        beautifiedText: 'We investigate the principles.',
        suggestions: [
          {
            id: 'sug-1',
            rangeStart: 14,
            rangeEnd: 18,
            originalText: 'um,',
            suggestedText: '',
            reason: 'Removed speech disfluency / filler',
          },
        ],
        language: 'en',
        provider: 'ollama',
      }),
    } as any);

    const req = new NextRequest('http://localhost:3000/api/dictation/beautify', {
      method: 'POST',
      headers: {
        cookie: `waims_session=${loginRes.sessionToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ text: 'We investigate, um, the principles.', lang: 'en' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.success).toBe(true);
    expect(body.beautifiedText).toBe('We investigate the principles.');
    expect(body.suggestions).toHaveLength(1);
    expect(body.suggestions[0].originalText).toBe('um,');
  });

  it('handles 503 fail-closed when worker AI service is unavailable', async () => {
    const email = `author_d_${Date.now()}@waims.internal`;
    defaultAuthEngine.register({
      name: 'Author D',
      email,
      password: 'Str0ng!Passw0rd#2026',
      role: 'author',
    });
    const loginRes = defaultAuthEngine.login({
      email,
      password: 'Str0ng!Passw0rd#2026',
    });

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({ error: 'Service Unavailable' }),
    } as any);

    const req = new NextRequest('http://localhost:3000/api/dictation/beautify', {
      method: 'POST',
      headers: {
        cookie: `waims_session=${loginRes.sessionToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ text: 'Some text', lang: 'hi' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error).toContain('unavailable');
  });
});
