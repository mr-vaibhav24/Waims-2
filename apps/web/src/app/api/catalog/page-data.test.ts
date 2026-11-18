import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultPageDataService } from '@waims/db';
import { GET as getCatalog } from './route';
import { GET as getCatalogSlug } from './[slug]/route';
import { GET as getAuthor } from '../authors/[id]/route';
import { GET as getInstitutionPublic } from '../institutions/public/[slug]/route';
import { GET as getAdminStats } from '../admin/stats/route';

function makeReq(url: string, cookie?: string): NextRequest {
  const headers = new Headers();
  headers.set('x-forwarded-for', '198.51.100.110');
  if (cookie) headers.set('cookie', `waims_session=${cookie}`);
  return new NextRequest(url, { method: 'GET', headers });
}

describe('Page Data APIs (/api/catalog, /api/catalog/[slug], /api/authors/[id], /api/admin/stats)', () => {
  let adminToken: string;
  let authorToken: string;
  let seq = 0;

  beforeEach(async () => {
    seq += 1;
    defaultPageDataService.setTestDataset({
      authors: [
        {
          id: 'author-p1',
          name: 'Dr. Kavita Sharma',
          email: 'hidden@uni.edu',
          role: 'author',
          title: 'Professor',
          phdStream: 'Physics',
          designation: 'Chair',
          institution: 'Delhi Science Institute',
          academicSummary: 'Quantum optics specialist.',
          photoUrl: null,
          orcidId: null,
          googleScholarId: null,
          websiteUrl: null,
          joinedAt: '2026-02-01T00:00:00Z'
        }
      ],
      publications: [
        {
          id: 'book-p1',
          type: 'book',
          title: 'Applied Photonics',
          subtitle: 'Volume I',
          hindiTitle: null,
          description: 'Peer-reviewed photonics volume.',
          hindiDescription: null,
          slug: 'applied-photonics',
          bookType: 'common',
          theme: 'Physics',
          keywords: ['Photonics', 'Optics'],
          language: 'en',
          isbn: '978-93-10000-01-0',
          doi: null,
          pageCount: 180,
          capacityPages: 200,
          currentPages: 180,
          coverUrl: null,
          status: 'published',
          authorId: 'author-p1',
          publishedAt: '2026-09-10T00:00:00Z'
        }
      ],
      chapters: [
        {
          id: 'ch-p1',
          bookId: 'book-p1',
          authorId: 'author-p1',
          chapterNumber: 1,
          title: 'Waveguide Basics',
          abstract: 'Fundamentals of optical waveguides.',
          pageCount: 25,
          wordCount: 5400,
          status: 'published'
        }
      ],
      qrateCards: [
        {
          id: 'qr-p1',
          publicationId: 'book-p1',
          status: 'confirmed',
          assessorId: 'assessor-1',
          confirmedAt: '2026-09-12T00:00:00Z',
          overallGrade: 'A',
          overallScore: 87,
          dimensions: [],
          badgeUrl: '/badges/book-p1.svg',
          verificationUrl: '/verify/qr-p1',
          verifiedAt: '2026-09-12T00:00:00Z'
        }
      ],
      institutions: [
        {
          id: 'inst-verified-1',
          slug: 'delhi-science-institute',
          name: 'Delhi Science Institute',
          type: 'University',
          city: 'New Delhi',
          state: 'Delhi',
          country: 'India',
          websiteUrl: 'https://dsi.example.test',
          about: 'Public research university focused on applied sciences.',
          logoUrl: null,
          verified: true,
          verifiedAt: '2026-01-15T00:00:00Z',
          joinedAt: '2026-01-10T00:00:00Z',
          isSample: false
        },
        {
          id: 'inst-unverified-1',
          slug: 'pending-college',
          name: 'Pending College',
          type: 'College',
          city: 'Pune',
          state: 'Maharashtra',
          country: 'India',
          websiteUrl: null,
          about: null,
          logoUrl: null,
          verified: false,
          verifiedAt: null,
          joinedAt: '2026-03-01T00:00:00Z',
          isSample: false
        }
      ],
      institutionMemberships: [{ institutionId: 'inst-verified-1', userId: 'author-p1' }],
      submissions: []
    });

    const suffix = `${seq}-${Date.now()}`;
    const regUser = async (prefix: string, role: 'admin' | 'author') => {
      const email = `${prefix}-${suffix}@waims.org`;
      await defaultAuthEngine.register({
        email,
        password: 'Password123!',
        name: `${prefix} User`,
        role
      });
      const login = await defaultAuthEngine.login({ email, password: 'Password123!' });
      return login.sessionToken!;
    };

    adminToken = await regUser('pd-admin', 'admin');
    authorToken = await regUser('pd-author', 'author');
  });

  afterEach(() => {
    defaultPageDataService.setTestDataset(null);
  });

  it('serves filtered catalog, book detail with confirmed Qrate, public author profile, and RBAC-guarded admin stats', async () => {
    const catRes = await getCatalog(makeReq('http://localhost:3000/api/catalog?stream=Physics&sort=qrate_desc'));
    expect(catRes.status).toBe(200);
    const catBody = await catRes.json();
    expect(catBody.items).toHaveLength(1);
    expect(catBody.items[0].slug).toBe('applied-photonics');

    const slugRes = await getCatalogSlug(
      makeReq('http://localhost:3000/api/catalog/applied-photonics'),
      { params: Promise.resolve({ slug: 'applied-photonics' }) }
    );
    expect(slugRes.status).toBe(200);
    const slugBody = await slugRes.json();
    expect(slugBody.chapters).toHaveLength(1);
    expect(slugBody.qrate.overallScore).toBe(87);

    const authRes = await getAuthor(
      makeReq('http://localhost:3000/api/authors/author-p1'),
      { params: Promise.resolve({ id: 'author-p1' }) }
    );
    expect(authRes.status).toBe(200);
    const authBody = await authRes.json();
    expect(authBody.works).toHaveLength(1);
    expect(JSON.stringify(authBody)).not.toContain('hidden@uni.edu');

    // Admin stats rejects unauthenticated (401) and non-admin (403)
    expect((await getAdminStats(makeReq('http://localhost:3000/api/admin/stats'))).status).toBe(401);
    expect((await getAdminStats(makeReq('http://localhost:3000/api/admin/stats', authorToken))).status).toBe(403);

    const statsRes = await getAdminStats(makeReq('http://localhost:3000/api/admin/stats', adminToken));
    expect(statsRes.status).toBe(200);
    expect(statsRes.headers.get('cache-control')).toBe('no-store');
    const statsBody = await statsRes.json();
    expect(statsBody.stats.publications.published).toBe(1);
    expect(statsBody.stats.qrate.confirmedCards).toBe(1);

    // Institution public profile: verified -> 200 with exact contract & zero private fields
    const instRes = await getInstitutionPublic(
      makeReq('http://localhost:3000/api/institutions/public/delhi-science-institute'),
      { params: Promise.resolve({ slug: 'delhi-science-institute' }) }
    );
    expect(instRes.status).toBe(200);
    const instBody = await instRes.json();
    expect(instBody.success).toBe(true);
    expect(instBody.institution.slug).toBe('delhi-science-institute');
    expect(instBody.institution.city).toBe('New Delhi');
    expect(instBody.institution.verifiedAt).toBe('2026-01-15T00:00:00Z');
    expect(instBody.members).toHaveLength(1);
    expect(instBody.works).toHaveLength(1);
    expect(JSON.stringify(instBody)).not.toContain('hidden@uni.edu');

    // Unverified institution -> JSON 404 (never exposed)
    const unverifiedRes = await getInstitutionPublic(
      makeReq('http://localhost:3000/api/institutions/public/pending-college'),
      { params: Promise.resolve({ slug: 'pending-college' }) }
    );
    expect(unverifiedRes.status).toBe(404);
    expect(unverifiedRes.headers.get('content-type')).toContain('application/json');

    // Unknown & invalid slugs -> JSON 404
    const missingRes = await getInstitutionPublic(
      makeReq('http://localhost:3000/api/institutions/public/does-not-exist'),
      { params: Promise.resolve({ slug: 'does-not-exist' }) }
    );
    expect(missingRes.status).toBe(404);
  });
});
