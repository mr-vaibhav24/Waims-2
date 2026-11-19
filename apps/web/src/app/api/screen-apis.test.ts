import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultScreenApisStore, defaultAnalyticsEngine, defaultConsultationBookingStore, defaultAuthEngine } from '@waims/db';
import { GET as getAudioAddons, POST as postAudioAddon } from './audio/addons/route';
import { GET as getReviews, POST as postReview } from './books/[id]/reviews/route';
import { POST as postReviewVote } from './books/[id]/reviews/[reviewId]/vote/route';
import { POST as postReviewReply } from './books/[id]/reviews/[reviewId]/reply/route';
import { GET as getAdminReviews } from './admin/reviews/route';
import { POST as postModerateReview } from './admin/reviews/[id]/moderate/route';
import { GET as getCatalogFacets } from './catalog/facets/route';
import { GET as getAnalyticsSeries } from './studio/analytics/series/route';
import { GET as getAnalyticsExport } from './studio/analytics/export/route';
import { GET as getConsultationPricing } from './services/consultation/pricing/route';
import { GET as getDeskTickets } from './admin/editorial-desk/tickets/route';
import { GET as getAudioBadge } from './books/[id]/audio/badge/route';
import { GET as getInstitutionReview, POST as postInstitutionReview } from './institutions/[id]/submissions/review/route';
import { GET as getProfileBuilder, POST as postProfileBuilder } from './institutions/[id]/profile-builder/route';
import { GET as getPressReleases, POST as postPressRelease } from './press-releases/route';
import { GET as getCopyright, POST as postCopyright } from './copyright/[bookId]/route';
import { GET as getIssues } from './periodicals/[id]/issues/route';
import { GET as getCfp } from './periodicals/[id]/cfp/route';

let adminCookie = '';

function makeReq(url: string, method: string, body?: unknown, cookie?: string): NextRequest {
  const headers = new Headers();
  if (body !== undefined) headers.set('content-type', 'application/json');
  if (cookie) headers.set('cookie', cookie);
  return new NextRequest(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe('Task F5 Screen API Routes End-to-End', () => {
  beforeEach(() => {
    defaultScreenApisStore.clear();

    try {
      defaultAuthEngine.register({
        name: 'Admin Desk Tester',
        email: 'desk-admin-test@waims.internal',
        password: 'Str0ng!Passw0rd#2026',
        role: 'super_admin',
      });
    } catch {
      // already registered
    }
    const login = defaultAuthEngine.login({
      email: 'desk-admin-test@waims.internal',
      password: 'Str0ng!Passw0rd#2026',
    });
    if (login.success && login.sessionToken) {
      adminCookie = `waims_session=${login.sessionToken}`;
    }
  });

  it('P3-T05: GET & POST /api/audio/addons', async () => {
    const getRes = await getAudioAddons(makeReq('http://localhost:3000/api/audio/addons?bookId=book-e2e', 'GET'));
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.addons).toHaveLength(3);

    const postRes = await postAudioAddon(
      makeReq('http://localhost:3000/api/audio/addons', 'POST', {
        bookId: 'book-e2e',
        addonType: 'ai_narration',
      })
    );
    expect(postRes.status).toBe(200);
    const postData = await postRes.json();
    expect(postData.ok).toBe(true);
    expect(postData.addon.status).toBe('ordered');
  });

  it('P3-T07: GET & POST /api/books/[id]/reviews', async () => {
    const emptyRes = await getReviews(
      makeReq('http://localhost:3000/api/books/book-e2e/reviews', 'GET'),
      { params: Promise.resolve({ id: 'book-e2e' }) }
    );
    expect(emptyRes.status).toBe(200);
    const emptyData = await emptyRes.json();
    expect(emptyData.reviews).toHaveLength(0);
    expect(emptyData.totalCount).toBe(0);

    const postRes = await postReview(
      makeReq('http://localhost:3000/api/books/book-e2e/reviews', 'POST', {
        rating: 5,
        title: 'Masterful exposition',
        body: 'A truly compelling academic work with clear structure.',
      }),
      { params: Promise.resolve({ id: 'book-e2e' }) }
    );
    expect(postRes.status).toBe(201);
    const postData = await postRes.json();
    expect(postData.ok).toBe(true);
    expect(postData.review.title).toBe('Masterful exposition');

    defaultScreenApisStore.moderateReview(postData.review.id, 'approved');

    const getRes = await getReviews(
      makeReq('http://localhost:3000/api/books/book-e2e/reviews', 'GET'),
      { params: Promise.resolve({ id: 'book-e2e' }) }
    );
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.reviews).toHaveLength(1);
    expect(getData.totalCount).toBe(1);
  });

  it('P3-T08: GET /api/books/[id]/audio/badge', async () => {
    // Unassigned honest empty state
    const emptyRes = await getAudioBadge(
      makeReq('http://localhost:3000/api/books/book-e2e/audio/badge', 'GET'),
      { params: Promise.resolve({ id: 'book-e2e' }) }
    );
    expect(emptyRes.status).toBe(200);
    const emptyData = await emptyRes.json();
    expect(emptyData.hasAudio).toBe(false);

    // After setting badge
    defaultScreenApisStore.setAudioBadge({
      bookId: 'book-e2e',
      hasAudio: true,
      format: 'ai',
      durationMinutes: 30,
    });
    const res = await getAudioBadge(
      makeReq('http://localhost:3000/api/books/book-e2e/audio/badge', 'GET'),
      { params: Promise.resolve({ id: 'book-e2e' }) }
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.hasAudio).toBe(true);
  });

  it('P4-T04: POST /api/institutions/[id]/submissions/review', async () => {
    const res = await postInstitutionReview(
      makeReq('http://localhost:3000/api/institutions/inst-99/submissions/review', 'POST', {
        chapterId: 'ch-42',
        action: 'approve',
      }),
      { params: Promise.resolve({ id: 'inst-99' }) }
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
  });

  it('P4-T06: GET & POST /api/institutions/[id]/profile-builder', async () => {
    // Unconfigured institution returns 404 honest empty state
    const emptyRes = await getProfileBuilder(
      makeReq('http://localhost:3000/api/institutions/inst-99/profile-builder', 'GET'),
      { params: Promise.resolve({ id: 'inst-99' }) }
    );
    expect(emptyRes.status).toBe(404);

    const postRes = await postProfileBuilder(
      makeReq('http://localhost:3000/api/institutions/inst-99/profile-builder', 'POST', {
        version: 2,
        puckBlocks: { banner: { title: 'Updated Campus Repository' } },
        published: true,
        updatedAt: new Date().toISOString(),
      }),
      { params: Promise.resolve({ id: 'inst-99' }) }
    );
    expect(postRes.status).toBe(200);
    const postData = await postRes.json();
    expect(postData.ok).toBe(true);

    const getRes = await getProfileBuilder(
      makeReq('http://localhost:3000/api/institutions/inst-99/profile-builder', 'GET'),
      { params: Promise.resolve({ id: 'inst-99' }) }
    );
    expect(getRes.status).toBe(200);
  });

  it('P5-T09: GET & POST /api/press-releases', async () => {
    const emptyRes = await getPressReleases();
    expect(emptyRes.status).toBe(200);
    const emptyData = await emptyRes.json();
    expect(emptyData.releases).toEqual([]);

    const postRes = await postPressRelease(
      makeReq('http://localhost:3000/api/press-releases', 'POST', {
        bookId: 'book-e2e',
        headline: 'Global Monograph Launch Announced',
        body: 'Academic work unveiled for international scholarly distribution.',
        targetOutlets: ['Reuters Academic', 'PTI Wire'],
        status: 'draft',
      })
    );
    expect(postRes.status).toBe(201);

    const getRes = await getPressReleases();
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.releases).toHaveLength(1);
  });

  it('P6-T05: GET & POST /api/copyright/[bookId]', async () => {
    // Unregistered book returns 404 honest empty state
    const emptyRes = await getCopyright(
      makeReq('http://localhost:3000/api/copyright/book-e2e', 'GET'),
      { params: Promise.resolve({ bookId: 'book-e2e' }) }
    );
    expect(emptyRes.status).toBe(404);

    const postRes = await postCopyright(
      makeReq('http://localhost:3000/api/copyright/book-e2e', 'POST', {}),
      { params: Promise.resolve({ bookId: 'book-e2e' }) }
    );
    expect(postRes.status).toBe(201);
    const postData = await postRes.json();
    expect(postData.registration.status).toBe('submitted');

    const getRes = await getCopyright(
      makeReq('http://localhost:3000/api/copyright/book-e2e', 'GET'),
      { params: Promise.resolve({ bookId: 'book-e2e' }) }
    );
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.status).toBe('submitted');
  });

  it('P7-T09: GET /api/periodicals/[id]/issues and /cfp returns honest empty arrays when unconfigured', async () => {
    const issuesRes = await getIssues(
      makeReq('http://localhost:3000/api/periodicals/journal-chem/issues', 'GET'),
      { params: Promise.resolve({ id: 'journal-chem' }) }
    );
    expect(issuesRes.status).toBe(200);
    const issuesData = await issuesRes.json();
    expect(issuesData.issues).toEqual([]);

    const cfpRes = await getCfp(
      makeReq('http://localhost:3000/api/periodicals/journal-chem/cfp', 'GET'),
      { params: Promise.resolve({ id: 'journal-chem' }) }
    );
    expect(cfpRes.status).toBe(200);
    const cfpData = await cfpRes.json();
    expect(cfpData.callsForPapers).toEqual([]);

    // Add configured issue and CFP
    defaultScreenApisStore.addPeriodicalIssue({
      id: 'iss-chem-1',
      periodicalId: 'journal-chem',
      volume: 1,
      issueNumber: 1,
      title: 'Inaugural Issue',
      publicationDate: '2026-12-01',
      articlesCount: 5,
    });
    const issuesRes2 = await getIssues(
      makeReq('http://localhost:3000/api/periodicals/journal-chem/issues', 'GET'),
      { params: Promise.resolve({ id: 'journal-chem' }) }
    );
    const issuesData2 = await issuesRes2.json();
    expect(issuesData2.issues).toHaveLength(1);
  });

  it('P1-T07: GET /api/catalog/facets returns aggregated facet counts', async () => {
    const res = await getCatalogFacets(makeReq('http://localhost:3000/api/catalog/facets', 'GET'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(Array.isArray(data.facets.streams)).toBe(true);
    expect(Array.isArray(data.facets.languages)).toBe(true);
    expect(Array.isArray(data.facets.types)).toBe(true);
    expect(typeof data.facets.pricing.free).toBe('number');
  });

  it('P3-T07: Reviews moderation, self-review blocking, voting, and JSON-LD', async () => {
    // 1. Self-review should be rejected with 403
    const selfRes = await postReview(
      makeReq('http://localhost:3000/api/books/book-auth/reviews', 'POST', {
        userId: 'author-alice',
        authorId: 'author-alice',
        rating: 5,
        title: 'My own masterpiece',
        body: 'I loved writing this book and giving myself five stars.',
      }),
      { params: Promise.resolve({ id: 'book-auth' }) }
    );
    expect(selfRes.status).toBe(403);

    // 2. Verified reader submission
    const submitRes = await postReview(
      makeReq('http://localhost:3000/api/books/book-auth/reviews', 'POST', {
        userId: 'reader-bob',
        authorId: 'author-alice',
        rating: 4,
        title: 'Thought-provoking analysis',
        body: 'Well researched and clear presentation of complex themes.',
        verifiedReader: true,
      }),
      { params: Promise.resolve({ id: 'book-auth' }) }
    );
    expect(submitRes.status).toBe(201);
    const submitData = await submitRes.json();
    const reviewId = submitData.review.id;

    // 3. Helpful vote
    const voteRes = await postReviewVote(
      makeReq(`http://localhost:3000/api/books/book-auth/reviews/${reviewId}/vote`, 'POST'),
      { params: Promise.resolve({ id: 'book-auth', reviewId }) }
    );
    expect(voteRes.status).toBe(200);
    const voteData = await voteRes.json();
    expect(voteData.helpfulVotes).toBe(1);

    // 4. Author reply
    const replyRes = await postReviewReply(
      makeReq(`http://localhost:3000/api/books/book-auth/reviews/${reviewId}/reply`, 'POST', {
        authorName: 'Dr. Alice',
        body: 'Thank you for your constructive feedback and thorough reading!',
      }),
      { params: Promise.resolve({ id: 'book-auth', reviewId }) }
    );
    expect(replyRes.status).toBe(200);
    const replyData = await replyRes.json();
    expect(replyData.review.authorReply?.body).toContain('Thank you');

    // 5. Moderation queue listing
    const queueRes = await getAdminReviews(makeReq('http://localhost:3000/api/admin/reviews', 'GET', undefined, adminCookie));
    expect(queueRes.status).toBe(200);
    const queueData = await queueRes.json();
    expect(queueData.reviews.some((r: { id: string }) => r.id === reviewId)).toBe(true);

    // 6. Moderation action: approve review
    const modRes = await postModerateReview(
      makeReq(`http://localhost:3000/api/admin/reviews/${reviewId}/moderate`, 'POST', {
        action: 'approve',
      }, adminCookie),
      { params: Promise.resolve({ id: reviewId }) }
    );
    expect(modRes.status).toBe(200);

    // 7. JSON-LD output
    const jsonLdRes = await getReviews(
      makeReq('http://localhost:3000/api/books/book-auth/reviews?format=jsonld', 'GET'),
      { params: Promise.resolve({ id: 'book-auth' }) }
    );
    expect(jsonLdRes.status).toBe(200);
    const jsonLd = await jsonLdRes.json();
    expect(jsonLd['@type']).toBe('Book');
    expect(jsonLd.aggregateRating?.ratingValue).toBe(4);
  });

  it('P3-T09: Author analytics series & CSV export', async () => {
    // Ingest sample reading event
    defaultAnalyticsEngine.ingestEvent({
      bookId: 'book-analytics-1',
      eventType: 'read_started',
      hasConsent: true,
    });

    const seriesRes = await getAnalyticsSeries(
      makeReq('http://localhost:3000/api/studio/analytics/series?authorId=author-1&days=7', 'GET')
    );
    expect(seriesRes.status).toBe(200);
    const series = await seriesRes.json();
    expect(series.days).toBe(7);
    expect(series.summary).toBeDefined();
    expect(Array.isArray(series.dailySeries)).toBe(true);
    expect(Array.isArray(series.trafficSources)).toBe(true);

    const exportRes = await getAnalyticsExport(
      makeReq('http://localhost:3000/api/studio/analytics/export?authorId=author-1&days=7', 'GET')
    );
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers.get('content-type')).toContain('text/csv');
    const csvText = await exportRes.text();
    expect(csvText).toContain('Date,Views,Reads Started,Reads Completed,Listen Minutes');
  });

  it('P6-T01: Unified consultation pricing & free first call rule', async () => {
    // 1. Initial consultation for guest-test is free
    const freeRes = await getConsultationPricing(
      makeReq('http://localhost:3000/api/services/consultation/pricing?type=raw_to_fine&guestId=guest-test', 'GET')
    );
    expect(freeRes.status).toBe(200);
    const freeData = await freeRes.json();
    expect(freeData.isFirstCallFree).toBe(true);
    expect(freeData.feePaise).toBe(0);
    expect(freeData.hostId).toBe('waims-raw-to-fine');

    // 2. Book a call
    defaultConsultationBookingStore.createBooking(
      {
        hostId: 'waims-raw-to-fine',
        type: 'raw_to_fine',
        startUtc: new Date(Date.now() + 86_400_000).toISOString(),
        endUtc: new Date(Date.now() + 86_400_000 + 1800_000).toISOString(),
        guestTimezone: 'Asia/Kolkata',
      },
      { id: 'guest-test', email: 'guest@university.edu', name: 'Guest Scholar' }
    );

    // 3. Subsequent call of the same type is priced
    const paidRes = await getConsultationPricing(
      makeReq('http://localhost:3000/api/services/consultation/pricing?type=raw_to_fine&guestId=guest-test', 'GET')
    );
    expect(paidRes.status).toBe(200);
    const paidData = await paidRes.json();
    expect(paidData.isFirstCallFree).toBe(false);
    expect(paidData.feePaise).toBe(149900);
  });

  it('P4-T04: Institution chapter review action and audit history', async () => {
    const postRes = await postInstitutionReview(
      makeReq('http://localhost:3000/api/institutions/inst-review/submissions/review', 'POST', {
        chapterId: 'ch-rev-1',
        action: 'trim',
        feedback: 'Shortened introduction section for concise presentation',
      }),
      { params: Promise.resolve({ id: 'inst-review' }) }
    );
    expect(postRes.status).toBe(200);
    const postData = await postRes.json();
    expect(postData.ok).toBe(true);
    expect(postData.historyCount).toBe(1);

    const getRes = await getInstitutionReview(
      makeReq('http://localhost:3000/api/institutions/inst-review/submissions/review', 'GET'),
      { params: Promise.resolve({ id: 'inst-review' }) }
    );
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.history).toHaveLength(1);
    expect(getData.history[0].feedback).toContain('Shortened introduction');
  });

  it('P2-T21b: Editorial desk tickets flat list with filters and stage counts', async () => {
    const res = await getDeskTickets(
      makeReq('http://localhost:3000/api/admin/editorial-desk/tickets?page=1&limit=10', 'GET', undefined, adminCookie)
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(Array.isArray(data.tickets)).toBe(true);
    expect(data.pagination).toBeDefined();
    expect(data.countsByStage).toBeDefined();
  });
});
