import { describe, it, expect, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from './route';
import { GET as getAudio } from './audio/[pageHash]/route';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Queue v6 #11 + Queue v8 #22: /api/reader/read-along routes', () => {
  it('validates request payload and rejects empty text with 400', async () => {
    const res = await POST(
      new NextRequest('http://localhost/api/reader/read-along', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: '   ', lang: 'en' }),
      })
    );
    expect(res.status).toBe(400);
  });

  it('fails closed with 503 when worker TTS is unreachable', async () => {
    const prev = process.env.WORKER_URL;
    process.env.WORKER_URL = 'http://127.0.0.1:1';
    try {
      const res = await POST(
        new NextRequest('http://localhost/api/reader/read-along', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            text: 'Read this academic paragraph aloud.',
            lang: 'en',
            voice: 'female',
            rate: 1,
          }),
        })
      );
      expect(res.status).toBe(503);
    } finally {
      if (prev === undefined) delete process.env.WORKER_URL;
      else process.env.WORKER_URL = prev;
    }
  });

  it('honestly propagates timingSource=estimated and aligned from worker', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          audioUrl: '/tts/read-along/audio/0123456789abcdef0123456789abcdef',
          timings: [{ word: 'Hello', startMs: 0, endMs: 420, charIndex: 0 }],
          durationMs: 420,
          pageHash: '0123456789abcdef0123456789abcdef',
          engine: 'indic_parler',
          cached: false,
          timingSource: 'estimated',
          alignerEngine: 'proportional_estimate',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const resEst = await POST(
      new NextRequest('http://localhost/api/reader/read-along', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: 'Hello', lang: 'en' }),
      })
    );
    expect(resEst.status).toBe(200);
    const bodyEst = await resEst.json();
    expect(bodyEst.timingSource).toBe('estimated');
    expect(bodyEst.alignerEngine).toBe('proportional_estimate');

    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          audioUrl: '/tts/read-along/audio/fedcba9876543210fedcba9876543210',
          timings: [{ word: 'Hello', startMs: 12, endMs: 390, charIndex: 0 }],
          durationMs: 420,
          pageHash: 'fedcba9876543210fedcba9876543210',
          engine: 'indic_parler',
          cached: false,
          timingSource: 'aligned',
          alignerEngine: 'faster_whisper',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );

    const resAligned = await POST(
      new NextRequest('http://localhost/api/reader/read-along', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: 'Hello', lang: 'en', requireAligned: true }),
      })
    );
    expect(resAligned.status).toBe(200);
    const bodyAligned = await resAligned.json();
    expect(bodyAligned.timingSource).toBe('aligned');
    expect(bodyAligned.alignerEngine).toBe('faster_whisper');
  });

  it('rejects non-hex pageHash on audio fetch with 400', async () => {
    const res = await getAudio(
      new NextRequest('http://localhost/api/reader/read-along/audio/..bad'),
      { params: Promise.resolve({ pageHash: '..bad' }) }
    );
    expect(res.status).toBe(400);
  });
});
