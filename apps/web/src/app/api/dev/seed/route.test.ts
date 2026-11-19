import { describe, expect, it, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST, GET } from './route';

describe('S3: Web Route /api/dev/seed', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('successfully seeds demo data when NODE_ENV is development', async () => {
    (process.env as Record<string, string | undefined>)['NODE_ENV'] = 'development';
    delete process.env.WAIMS_ENVIRONMENT;

    const req = new NextRequest('http://localhost:3000/api/dev/seed', { method: 'POST' });
    const res = await POST(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.counts.editors).toBeGreaterThanOrEqual(3);
    expect(body.counts.publishedBooks.free).toBe(1);
    expect(body.counts.publishedBooks.paid).toBe(1);
  });

  it('rejects POST request in production without force flag with 403', async () => {
    (process.env as Record<string, string | undefined>)['NODE_ENV'] = 'production';
    delete process.env.WAIMS_FORCE_DEMO;

    const req = new NextRequest('http://localhost:3000/api/dev/seed', { method: 'POST' });
    const res = await POST(req);
    expect(res.status).toBe(403);

    const body = await res.json();
    expect(body.error).toContain('disabled');
  });

  it('allows POST request in production when x-force-demo header is set (non-CI)', async () => {
    (process.env as Record<string, string | undefined>)['NODE_ENV'] = 'production';
    delete process.env.CI;
    delete process.env.GITHUB_ACTIONS;

    const req = new NextRequest('http://localhost:3000/api/dev/seed', {
      method: 'POST',
      headers: { 'x-force-demo': '1' },
    });
    const res = await POST(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.success).toBe(true);
  });

  it('GET responds with same seeding behavior', async () => {
    (process.env as Record<string, string | undefined>)['NODE_ENV'] = 'development';
    const req = new NextRequest('http://localhost:3000/api/dev/seed', { method: 'GET' });
    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
  });
});
