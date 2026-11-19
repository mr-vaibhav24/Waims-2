import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  defaultAuthEngine,
  defaultEditorialDeskEngine,
  defaultPageDataService,
} from '@waims/db';
import { POST as publishRoute } from './route';
import { GET as getCatalog } from '../../catalog/route';
import { GET as getCatalogSlug } from '../../catalog/[slug]/route';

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
  headers.set('x-forwarded-for', '127.0.0.1');
  if (init.token) headers.set('cookie', `waims_session=${init.token}`);
  if (init.body !== undefined) headers.set('content-type', 'application/json');
  return new NextRequest(url, {
    method: init.method ?? 'POST',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

describe('Publish Pipeline API (POST /api/studio/publish) P2-T19', () => {
  beforeEach(() => {
    defaultPageDataService.clearDynamicPublications();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const req = makeReq('http://localhost:3000/api/studio/publish', {
      body: { submissionId: 'sub-x', title: 'Test', authorId: 'auth-x', authorName: 'Author' },
    });
    const res = await publishRoute(req);
    expect(res.status).toBe(401);
  });

  it('rejects unauthorized author attempting to publish someone else book', async () => {
    const authorA = signIn('Author A', `author-a-${Date.now()}@example.com`, 'author');
    const req = makeReq('http://localhost:3000/api/studio/publish', {
      token: authorA.token,
      body: {
        submissionId: 'sub-other',
        title: 'Other Book',
        authorId: 'someone-else',
        authorName: 'Other Person',
      },
    });
    const res = await publishRoute(req);
    expect(res.status).toBe(403);
  });

  it('rejects publishing when editorial ticket is not approved', async () => {
    const author = signIn('Author Self', `author-s-${Date.now()}@example.com`, 'author');
    const submissionId = `sub-pending-${Date.now()}`;
    const pubId = `pub-pending-${Date.now()}`;

    await defaultEditorialDeskEngine.createTicket(
      {
        submissionId,
        publicationId: pubId,
        title: 'Unapproved Manuscript',
        workType: 'book',
        language: 'en',
      },
      { id: author.userId, name: 'Author Self' }
    );

    const req = makeReq('http://localhost:3000/api/studio/publish', {
      token: author.token,
      body: {
        submissionId,
        publicationId: pubId,
        title: 'Unapproved Manuscript',
        authorId: author.userId,
        authorName: 'Author Self',
        chapters: [{ id: 'ch-1', title: 'Chapter 1' }],
      },
    });
    const res = await publishRoute(req);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toMatch(/not received final editorial approval/i);
  });

  it('publishes approved book, displays in /api/catalog, and verifies in /api/catalog/[slug]', async () => {
    const author = signIn('Dr. Arya', `author-arya-${Date.now()}@example.com`, 'author');
    const admin = signIn('Admin Desk', `admin-desk-${Date.now()}@example.com`, 'admin');
    const s = `${Date.now()}`;
    const submissionId = `sub-app-${s}`;
    const pubId = `pub-app-${s}`;
    const slug = `vedic-mathematics-insights-${s}`;

    // 1. Create ticket and approve it through all review stages
    const ticket = await defaultEditorialDeskEngine.createTicket(
      {
        submissionId,
        publicationId: pubId,
        title: 'Vedic Mathematics Insights',
        workType: 'book',
        language: 'en',
      },
      { id: author.userId, name: 'Dr. Arya' }
    );

    await defaultEditorialDeskEngine.recordDecision(
      ticket.id,
      { decision: 'approve', note: 'Passed junior review' },
      { id: admin.userId, role: 'admin' }
    );

    await defaultEditorialDeskEngine.recordDecision(
      ticket.id,
      { decision: 'approve', note: 'Passed senior review final approval' },
      { id: admin.userId, role: 'admin' }
    );

    // 2. Author publishes the book
    const publishReq = makeReq('http://localhost:3000/api/studio/publish', {
      token: author.token,
      body: {
        submissionId,
        publicationId: pubId,
        title: 'Vedic Mathematics Insights',
        slug,
        authorId: author.userId,
        authorName: 'Dr. Arya',
        authorEmail: `author-arya-${s}@example.com`,
        allowDownload: true,
        chapters: [
          { id: `ch-1-${s}`, title: 'Sutra Analysis', pageCount: 20 },
          { id: `ch-2-${s}`, title: 'Algebraic Applications', pageCount: 30 },
        ],
      },
    });

    const publishRes = await publishRoute(publishReq);
    expect(publishRes.status).toBe(200);
    const publishBody = await publishRes.json();
    expect(publishBody.result.success).toBe(true);
    expect(publishBody.result.status).toBe('published');
    expect(publishBody.result.slug).toBe(slug);
    expect(publishBody.result.certificateRegNo).toMatch(/^WAIMS-\d{4}-BK-[A-Z0-9]+$/);

    // 3. GET /api/catalog must show this published book
    const catalogReq = makeReq('http://localhost:3000/api/catalog', { method: 'GET' });
    const catalogRes = await getCatalog(catalogReq);
    expect(catalogRes.status).toBe(200);
    const catalogData = await catalogRes.json();
    const found = catalogData.items.find((item: { slug: string }) => item.slug === slug);
    expect(found).toBeDefined();
    expect(found.title).toBe('Vedic Mathematics Insights');

    // 4. GET /api/catalog/[slug] must show full detail and chapters
    const slugReq = makeReq(`http://localhost:3000/api/catalog/${slug}`, { method: 'GET' });
    const slugRes = await getCatalogSlug(slugReq, {
      params: Promise.resolve({ slug }),
    });
    expect(slugRes.status).toBe(200);
    const slugData = await slugRes.json();
    expect(slugData.item.title).toBe('Vedic Mathematics Insights');
    expect(slugData.chapters.length).toBe(2);
  });
});
