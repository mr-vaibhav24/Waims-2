import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { GET as getAudioAddons, POST as postAudioAddon } from './audio/addons/route';
import { GET as getReviews, POST as postReview } from './books/[id]/reviews/route';
import { GET as getAudioBadge } from './books/[id]/audio/badge/route';
import { POST as postInstitutionReview } from './institutions/[id]/submissions/review/route';
import { GET as getProfileBuilder, POST as postProfileBuilder } from './institutions/[id]/profile-builder/route';
import { GET as getPressReleases, POST as postPressRelease } from './press-releases/route';
import { GET as getCopyright, POST as postCopyright } from './copyright/[bookId]/route';
import { GET as getIssues } from './periodicals/[id]/issues/route';
import { GET as getCfp } from './periodicals/[id]/cfp/route';

function makeReq(url: string, method: string, body?: unknown): NextRequest {
  const headers = new Headers();
  if (body !== undefined) headers.set('content-type', 'application/json');
  return new NextRequest(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe('Task F5 Screen API Routes End-to-End', () => {
  beforeEach(() => {
    defaultScreenApisStore.clear();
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
    const initialRes = await getPressReleases();
    expect(initialRes.status).toBe(200);
    const initialData = await initialRes.json();
    const initialCount = initialData.releases.length;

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
    expect(getData.releases).toHaveLength(initialCount + 1);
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
});
