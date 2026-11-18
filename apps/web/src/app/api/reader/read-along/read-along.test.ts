import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from './route';
import { GET as getAudio } from './audio/[pageHash]/route';

describe('Queue v6 #11: /api/reader/read-along routes', () => {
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
          body: JSON.stringify({ text: 'Read this academic paragraph aloud.', lang: 'en', voice: 'female', rate: 1 }),
        })
      );
      expect(res.status).toBe(503);
    } finally {
      if (prev === undefined) delete process.env.WORKER_URL;
      else process.env.WORKER_URL = prev;
    }
  });

  it('rejects non-hex pageHash on audio fetch with 400', async () => {
    const res = await getAudio(
      new NextRequest('http://localhost/api/reader/read-along/audio/..bad'),
      { params: Promise.resolve({ pageHash: '..bad' }) }
    );
    expect(res.status).toBe(400);
  });
});
