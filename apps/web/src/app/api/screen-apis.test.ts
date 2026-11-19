import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';
import { GET as getAudioAddons, POST as postAudioAddon } from './audio/addons/route';
import { GET as getReviews, POST as postReview } from './books/[id]/reviews/route';
import { GET as getAudioBadge } from './books/[id]/audio/badge/route';
import { POST as postInstitutionReview } from './institutions/[id]/submissions/review/route';
import { GET as getProfileBuilder, POST as postProfileBuilder } from './institutions/[id]/profile-builder/route';
import { POST as publishProfileBuilder } from './institutions/[id]/profile-builder/publish/route';
import { GET as getProfileBuilderVersions } from './institutions/[id]/profile-builder/versions/route';
import { POST as rollbackProfileBuilder } from './institutions/[id]/profile-builder/rollback/route';
import { GET as getResearchMetrics } from './institutions/[id]/research/metrics/route';
import { GET as exportResearchData } from './institutions/[id]/research/export/route';
import { GET as getBroadcastMedia, POST as postBroadcastMedia } from './broadcasts/[id]/media/route';
import { GET as getPressReleases, POST as postPressRelease } from './press-releases/route';
import { POST as orderPressRelease } from './press-releases/order/route';
import { GET as getPressReleaseById } from './press-releases/[id]/route';
import { PATCH as updatePressReleaseStatus } from './press-releases/[id]/status/route';
import { GET as getCopyright, POST as postCopyright, PATCH as patchCopyright } from './copyright/[bookId]/route';
import { GET as getIssues, POST as postIssue } from './periodicals/[id]/issues/route';
import { GET as getCfp, POST as postCfp } from './periodicals/[id]/cfp/route';
import { GET as getJournalIssues, POST as postJournalIssue } from './journals/[id]/issues/route';
import { GET as getJournalCfp, POST as postJournalCfp } from './journals/[id]/cfp/route';

function makeReq(url: string, method: string, body?: unknown, headersMap?: Record<string, string>): NextRequest {
  const headers = new Headers();
  if (body !== undefined) headers.set('content-type', 'application/json');
  if (headersMap) {
    for (const [k, v] of Object.entries(headersMap)) {
      headers.set(k, v);
    }
  }
  return new NextRequest(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe('Task F5 & S14 Phase Backend API Routes End-to-End', () => {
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
    const emptyRes = await getAudioBadge(
      makeReq('http://localhost:3000/api/books/book-e2e/audio/badge', 'GET'),
      { params: Promise.resolve({ id: 'book-e2e' }) }
    );
    expect(emptyRes.status).toBe(200);
    const emptyData = await emptyRes.json();
    expect(emptyData.hasAudio).toBe(false);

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

  it('P4-T06: SDUI Profile Builder (guardrails, publish, versions & rollback)', async () => {
    // Honest 404 when unconfigured
    const emptyRes = await getProfileBuilder(
      makeReq('http://localhost:3000/api/institutions/inst-99/profile-builder', 'GET'),
      { params: Promise.resolve({ id: 'inst-99' }) }
    );
    expect(emptyRes.status).toBe(404);

    // Guardrail rejection: raw script tag
    const badRes = await postProfileBuilder(
      makeReq('http://localhost:3000/api/institutions/inst-99/profile-builder', 'POST', {
        version: 1,
        puckBlocks: { root: {}, xss: { type: 'hero', html: '<script>evil()</script>' } },
        published: false,
        updatedAt: new Date().toISOString(),
      }),
      { params: Promise.resolve({ id: 'inst-99' }) }
    );
    expect(badRes.status).toBe(400);
    const badData = await badRes.json();
    expect(badData.error).toContain('Guardrail');

    // Valid draft save
    const postRes = await postProfileBuilder(
      makeReq('http://localhost:3000/api/institutions/inst-99/profile-builder', 'POST', {
        version: 1,
        puckBlocks: {
          root: { title: 'IIT Delhi Research Portal' },
          hero: { type: 'hero', title: 'Institute of Eminence' },
          stats: { type: 'stats', count: 1200 },
        },
        published: false,
        updatedAt: new Date().toISOString(),
      }),
      { params: Promise.resolve({ id: 'inst-99' }) }
    );
    expect(postRes.status).toBe(200);

    // Publish endpoint
    const pubRes = await publishProfileBuilder(
      makeReq('http://localhost:3000/api/institutions/inst-99/profile-builder/publish', 'POST', {
        publishedBy: 'admin-raghav',
        changelog: 'Official 2026 academic launch',
      }),
      { params: Promise.resolve({ id: 'inst-99' }) }
    );
    expect(pubRes.status).toBe(200);
    const pubData = await pubRes.json();
    expect(pubData.data.published).toBe(true);
    expect(pubData.data.version).toBe(2);

    // Check version list
    const verRes = await getProfileBuilderVersions(
      makeReq('http://localhost:3000/api/institutions/inst-99/profile-builder/versions', 'GET'),
      { params: Promise.resolve({ id: 'inst-99' }) }
    );
    expect(verRes.status).toBe(200);
    const verData = await verRes.json();
    expect(verData.versions).toHaveLength(1);

    // Rollback to version 1
    const rbRes = await rollbackProfileBuilder(
      makeReq('http://localhost:3000/api/institutions/inst-99/profile-builder/rollback', 'POST', {
        version: 1,
      }),
      { params: Promise.resolve({ id: 'inst-99' }) }
    );
    expect(rbRes.status).toBe(200);
    const rbData = await rbRes.json();
    expect(rbData.data.version).toBe(3);
  });

  it('P4-T07: Institution Research Dashboard (metrics & NAAC/NIRF CSV export)', async () => {
    // Metrics endpoint
    const metricsRes = await getResearchMetrics(
      makeReq('http://localhost:3000/api/institutions/inst-iit/research/metrics', 'GET'),
      { params: Promise.resolve({ id: 'inst-iit' }) }
    );
    expect(metricsRes.status).toBe(200);
    const metricsData = await metricsRes.json();
    expect(metricsData.ok).toBe(true);
    expect(metricsData.metrics.totalPublications).toBeGreaterThan(0);
    expect(metricsData.metrics.averageQrateScore).toBeGreaterThan(80);
    expect(metricsData.metrics.byDepartment.length).toBeGreaterThan(0);

    // NAAC CSV export
    const exportRes = await exportResearchData(
      makeReq('http://localhost:3000/api/institutions/inst-iit/research/export?format=csv', 'GET'),
      { params: Promise.resolve({ id: 'inst-iit' }) }
    );
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers.get('content-type')).toContain('text/csv');
    expect(exportRes.headers.get('content-disposition')).toContain('attachment');
    const csvText = await exportRes.text();
    expect(csvText).toContain('Sl No,Title,Authors,Department,Publication Type,Identifier,DOI,Year,Qrate Score,Qrate Band,Open Access,Citations');
    expect(csvText).toContain('Quantum Key Distribution');
  });

  it('P5-T04: Broadcasts media upload & audio summary', async () => {
    // Honest 404 when not yet uploaded
    const emptyRes = await getBroadcastMedia(
      makeReq('http://localhost:3000/api/broadcasts/bcast-88/media', 'GET'),
      { params: Promise.resolve({ id: 'bcast-88' }) }
    );
    expect(emptyRes.status).toBe(404);

    // Upload media record
    const postRes = await postBroadcastMedia(
      makeReq('http://localhost:3000/api/broadcasts/bcast-88/media', 'POST', {
        videoUrl: 'https://cdn.waims.org/broadcasts/bcast-88/master.mp4',
        youtubeUrl: 'https://youtube.com/watch?v=sample88',
        durationSeconds: 1500,
        transcript: 'Full transcript of broadcast interview exploring renewable materials.',
        chapters: [
          { timeSeconds: 0, title: 'Opening Remarks' },
          { timeSeconds: 450, title: 'Industrial Applications' },
        ],
        audioSummaryUrl: 'https://cdn.waims.org/broadcasts/bcast-88/summary.mp3',
        audioSummaryDurationSeconds: 120,
        keyTakeaways: ['Bio-polymers replace synthetic packaging', 'Scalable continuous flow catalysis'],
        status: 'ready',
      }),
      { params: Promise.resolve({ id: 'bcast-88' }) }
    );
    expect(postRes.status).toBe(201);
    const postData = await postRes.json();
    expect(postData.success).toBe(true);
    expect(postData.media.broadcastId).toBe('bcast-88');

    // Retrieve uploaded media
    const getRes = await getBroadcastMedia(
      makeReq('http://localhost:3000/api/broadcasts/bcast-88/media', 'GET'),
      { params: Promise.resolve({ id: 'bcast-88' }) }
    );
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.media.chapters).toHaveLength(2);
    expect(getData.media.audioSummaryUrl).toBe('https://cdn.waims.org/broadcasts/bcast-88/summary.mp3');
  });

  it('P5-T09: Press Release order flow, editor review status & NewsArticle JSON-LD', async () => {
    // List initial releases
    const listRes = await getPressReleases();
    expect(listRes.status).toBe(200);

    // Direct draft creation
    const draftRes = await postPressRelease(
      makeReq('http://localhost:3000/api/press-releases', 'POST', {
        bookId: 'book-draft',
        headline: 'Preliminary Monograph Working Paper Released',
        body: 'Pre-release manuscript circulation for peer feedback.',
        targetOutlets: ['Open Science Wire'],
      })
    );
    expect(draftRes.status).toBe(201);

    // Order press release
    const orderRes = await orderPressRelease(
      makeReq('http://localhost:3000/api/press-releases/order', 'POST', {
        bookId: 'book-e2e',
        headline: 'Global Monograph Launch Announced by WAIMS Press',
        body: 'Comprehensive scholarly study unveiled for global distribution and open-access repositories.',
        targetOutlets: ['PTI Academic', 'ANI Wire'],
        paymentMethod: 'razorpay',
      })
    );
    expect(orderRes.status).toBe(201);
    const orderData = await orderRes.json();
    expect(orderData.ok).toBe(true);
    expect(orderData.pressRelease.status).toBe('ordered');

    const prId = orderData.pressRelease.id;

    // Fetch individual release with NewsArticle JSON-LD
    const getRes = await getPressReleaseById(
      makeReq(`http://localhost:3000/api/press-releases/${prId}`, 'GET'),
      { params: Promise.resolve({ id: prId }) }
    );
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.newsArticleJsonLd['@type']).toBe('NewsArticle');
    expect(getData.newsArticleJsonLd.headline).toBe('Global Monograph Launch Announced by WAIMS Press');

    // Editor status update
    const patchRes = await updatePressReleaseStatus(
      makeReq(`http://localhost:3000/api/press-releases/${prId}/status`, 'PATCH', {
        status: 'approved',
        editorNotes: 'Verified editorial standards and citation links.',
        reviewedBy: 'senior_editor_kavita',
      }),
      { params: Promise.resolve({ id: prId }) }
    );
    expect(patchRes.status).toBe(200);
    const patchData = await patchRes.json();
    expect(patchData.pressRelease.status).toBe('approved');
    expect(patchData.pressRelease.editorNotes).toContain('editorial standards');
  });

  it('P6-T05: Copyright Add-on order, checklist & status tracking', async () => {
    // Submit / order copyright
    const postRes = await postCopyright(
      makeReq('http://localhost:3000/api/copyright/book-e2e', 'POST', {}),
      { params: Promise.resolve({ bookId: 'book-e2e' }) }
    );
    expect(postRes.status).toBe(201);
    const postData = await postRes.json();
    expect(postData.registration.status).toBe('submitted');
    expect(postData.registration.disclaimer).toContain('copyright remains exclusively with the author');
    expect(postData.registration.documentsChecklist.authorNoc).toBe(true);

    // Fetch copyright
    const getRes = await getCopyright(
      makeReq('http://localhost:3000/api/copyright/book-e2e', 'GET'),
      { params: Promise.resolve({ bookId: 'book-e2e' }) }
    );
    expect(getRes.status).toBe(200);

    // Update tracking
    const patchRes = await patchCopyright(
      makeReq('http://localhost:3000/api/copyright/book-e2e', 'PATCH', {
        status: 'registered',
        certificateUrl: 'https://cdn.waims.org/certificates/cr-book-e2e.pdf',
        statusNotes: 'Registration certified under Section 45.',
      }),
      { params: Promise.resolve({ bookId: 'book-e2e' }) }
    );
    expect(patchRes.status).toBe(200);
    const patchData = await patchRes.json();
    expect(patchData.registration.status).toBe('registered');
    expect(patchData.registration.certificateUrl).toBe('https://cdn.waims.org/certificates/cr-book-e2e.pdf');
    expect(patchData.registration.trackingHistory).toHaveLength(2);
  });

  it('P7-T09: Periodical & Journal Issues & Calls for Papers', async () => {
    // Create issue
    const issueRes = await postIssue(
      makeReq('http://localhost:3000/api/periodicals/journal-bio/issues', 'POST', {
        volume: 8,
        issueNumber: 2,
        title: 'Special Issue on Plant Genomics',
        theme: 'CRISPR Agronomic Innovations',
        publicationDate: '2026-11-20',
        issn: '1234-5678',
        articles: [
          {
            title: 'Transcriptomic Analysis of Drought Resistance in Millets',
            authors: ['Dr. P. Deshmukh', 'A. Sharma'],
            doi: '10.1000/182/bio-01',
            pages: '12-34',
          },
        ],
        status: 'published',
      }),
      { params: Promise.resolve({ id: 'journal-bio' }) }
    );
    expect(issueRes.status).toBe(201);
    const issueData = await issueRes.json();
    expect(issueData.issue.volume).toBe(8);
    expect(issueData.issue.articlesCount).toBe(1);

    // Check issues list
    const getIssuesRes = await getIssues(
      makeReq('http://localhost:3000/api/periodicals/journal-bio/issues', 'GET'),
      { params: Promise.resolve({ id: 'journal-bio' }) }
    );
    expect(getIssuesRes.status).toBe(200);
    const getIssuesData = await getIssuesRes.json();
    expect(getIssuesData.issues).toHaveLength(1);

    // Create Call for Papers
    const cfpRes = await postCfp(
      makeReq('http://localhost:3000/api/periodicals/journal-bio/cfp', 'POST', {
        title: 'Call for Papers: Winter 2026 Special Issue',
        description: 'Original research papers invited on high-altitude agricultural bioinformatics.',
        topics: ['Bioinformatics', 'Agronomy', 'Climate Resilience'],
        deadline: '2026-12-31',
        submissionGuidelines: 'Standard IEEE citation format.',
        guestEditors: ['Prof. N. Kulkarni'],
      }),
      { params: Promise.resolve({ id: 'journal-bio' }) }
    );
    expect(cfpRes.status).toBe(201);
    const cfpData = await cfpRes.json();
    expect(cfpData.callForPapers.status).toBe('open');

    // Check CFP list
    const getCfpRes = await getCfp(
      makeReq('http://localhost:3000/api/periodicals/journal-bio/cfp', 'GET'),
      { params: Promise.resolve({ id: 'journal-bio' }) }
    );
    expect(getCfpRes.status).toBe(200);
    const getCfpData = await getCfpRes.json();
    expect(getCfpData.callsForPapers).toHaveLength(1);

    // Verify journal aliases work seamlessly (including POST)
    const journalIssuesRes = await getJournalIssues(
      makeReq('http://localhost:3000/api/journals/journal-bio/issues', 'GET'),
      { params: Promise.resolve({ id: 'journal-bio' }) }
    );
    expect(journalIssuesRes.status).toBe(200);

    const journalPostIssueRes = await postJournalIssue(
      makeReq('http://localhost:3000/api/journals/journal-bio/issues', 'POST', {
        volume: 8,
        issueNumber: 3,
        title: 'Winter Genomics Supplementary',
        publicationDate: '2026-12-15',
        articles: [],
      }),
      { params: Promise.resolve({ id: 'journal-bio' }) }
    );
    expect(journalPostIssueRes.status).toBe(201);

    const journalCfpRes = await getJournalCfp(
      makeReq('http://localhost:3000/api/journals/journal-bio/cfp', 'GET'),
      { params: Promise.resolve({ id: 'journal-bio' }) }
    );
    expect(journalCfpRes.status).toBe(200);

    const journalPostCfpRes = await postJournalCfp(
      makeReq('http://localhost:3000/api/journals/journal-bio/cfp', 'POST', {
        title: 'Spring 2027 Advance Call',
        description: 'Advance papers for spring issue.',
        topics: ['Genomics'],
        deadline: '2027-02-01',
      }),
      { params: Promise.resolve({ id: 'journal-bio' }) }
    );
    expect(journalPostCfpRes.status).toBe(201);
  });
});
