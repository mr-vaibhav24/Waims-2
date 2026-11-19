import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultPublicCatalogRepository } from '@waims/db';
import { GET, POST } from './route';

function signIn(name: string, email: string, role: 'admin' | 'reader' | 'author' = 'admin'): string {
  defaultAuthEngine.register({ name, email, password: 'Str0ng!Passw0rd#2026', role });
  const res = defaultAuthEngine.login({ email, password: 'Str0ng!Passw0rd#2026' });
  if (!res.success || !res.sessionToken) throw new Error('test login failed');
  return res.sessionToken;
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

describe('S13 / P2-T19-S3: /api/admin/books/[id]/identifiers HTTP route', () => {
  const stamp = Date.now();
  let adminToken: string;
  let readerToken: string;
  const bookId = 'pub-book-admin-test-01';

  beforeEach(() => {
    adminToken = signIn('Admin Staff', `admin-${stamp}-${Math.random()}@waims.org`, 'admin');
    readerToken = signIn('Reader Anon', `reader-${stamp}-${Math.random()}@example.test`, 'reader');

    defaultPublicCatalogRepository.replaceDataset({
      publications: [
        {
          id: bookId,
          type: 'book',
          title: 'Vedic Mathematics Reimagined',
          subtitle: null,
          hindiTitle: null,
          description: 'A modern pedagogical framework',
          hindiDescription: null,
          slug: 'vedic-mathematics-reimagined',
          bookType: 'individual',
          theme: 'Mathematics',
          keywords: ['math', 'pedagogy'],
          language: 'en',
          isbn: null,
          doi: null,
          pageCount: 310,
          coverUrl: null,
          status: 'published',
          authorId: 'author-88',
          publishedAt: new Date().toISOString(),
        },
      ],
    });
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await POST(
      makeReq(`http://localhost/api/admin/books/${bookId}/identifiers`, {
        method: 'POST',
        body: { isbn: '978-0-306-40615-7' },
      }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(res.status).toBe(401);
  });

  it('rejects non-admin role with 403 Forbidden', async () => {
    const res = await POST(
      makeReq(`http://localhost/api/admin/books/${bookId}/identifiers`, {
        method: 'POST',
        token: readerToken,
        body: { isbn: '978-0-306-40615-7' },
      }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(res.status).toBe(403);
  });

  it('allows admin to assign valid ISBN and DOI to published book', async () => {
    const res = await POST(
      makeReq(`http://localhost/api/admin/books/${bookId}/identifiers`, {
        method: 'POST',
        token: adminToken,
        body: {
          isbn: '978-0-306-40615-7',
          doi: '10.60142/waims.vedic-math-01',
        },
      }),
      { params: Promise.resolve({ id: bookId }) }
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.isbn).toBe('978-0-306-40615-7');
    expect(data.isbn13).toBe('9780306406157');
    expect(data.doi).toBe('10.60142/waims.vedic-math-01');

    // Verify GET route returns the assigned identifiers
    const getRes = await GET(
      makeReq(`http://localhost/api/admin/books/${bookId}/identifiers`, {
        token: adminToken,
      }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.isbn).toBe('978-0-306-40615-7');
    expect(getData.doi).toBe('10.60142/waims.vedic-math-01');
  });

  it('rejects invalid ISBN checksum with 400', async () => {
    const res = await POST(
      makeReq(`http://localhost/api/admin/books/${bookId}/identifiers`, {
        method: 'POST',
        token: adminToken,
        body: { isbn: '978-0-306-40615-0' }, // invalid check digit
      }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toContain('ISBN');
  });

  it('rejects invalid DOI format with 400', async () => {
    const res = await POST(
      makeReq(`http://localhost/api/admin/books/${bookId}/identifiers`, {
        method: 'POST',
        token: adminToken,
        body: { doi: 'bad-doi/123' },
      }),
      { params: Promise.resolve({ id: bookId }) }
    );
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toContain('Invalid');
  });
});
