import { describe, it, expect, beforeEach } from 'vitest';
import { defaultScreenApisStore } from './store';

describe('Task F5 & S14 Screen APIs Store', () => {
  beforeEach(() => {
    defaultScreenApisStore.clear();
  });

  it('P3-T05: retrieves and orders audio add-on packages', () => {
    const addons = defaultScreenApisStore.getAudioAddons('book-101');
    expect(addons.length).toBe(3);
    const ordered = defaultScreenApisStore.orderAudioAddon('book-101', 'ai_narration');
    expect(ordered.status).toBe('ordered');
  });

  it('P3-T07: handles book review submission, retrieval, and admin moderation', () => {
    // Empty state
    const emptyStats = defaultScreenApisStore.getBookReviews('book-101');
    expect(emptyStats.reviews).toHaveLength(0);
    expect(emptyStats.totalCount).toBe(0);

    const review = defaultScreenApisStore.submitReview('book-101', 'user-1', 'Pooja', {
      rating: 5,
      title: 'Remarkable research',
      body: 'Essential reading for scholars and practitioners in this field.',
    });
    expect(review.status).toBe('pending');
    expect(defaultScreenApisStore.listPendingReviews().length).toBeGreaterThanOrEqual(1);

    const moderated = defaultScreenApisStore.moderateReview(review.id, 'approved');
    expect(moderated?.status).toBe('approved');

    const bookStats = defaultScreenApisStore.getBookReviews('book-101');
    expect(bookStats.totalCount).toBe(1);
    expect(bookStats.averageRating).toBe(5);
  });

  it('P3-T08: retrieves audio badges and returns honest false state when unassigned', () => {
    // Unassigned honest empty state
    const emptyBadge = defaultScreenApisStore.getAudioBadge('book-101');
    expect(emptyBadge.hasAudio).toBe(false);

    // After setting badge
    defaultScreenApisStore.setAudioBadge({
      bookId: 'book-101',
      hasAudio: true,
      format: 'ai',
      durationMinutes: 45,
    });
    const badge = defaultScreenApisStore.getAudioBadge('book-101');
    expect(badge.hasAudio).toBe(true);
    expect(badge.format).toBe('ai');
  });

  it('P4-T04: reviews and updates chapter submission in institution', () => {
    const res = defaultScreenApisStore.reviewChapterAction('inst-1', {
      chapterId: 'ch-1',
      action: 'approve',
    });
    expect(res.ok).toBe(true);
    expect(res.action).toBe('approve');
  });

  it('P4-T06: provides honest null on empty, enforces guardrails, versions and rolls back profile builder data', () => {
    // Empty state returns null
    expect(defaultScreenApisStore.getProfileBuilderData('inst-1')).toBeNull();

    // Guardrail rejection: raw script
    expect(() =>
      defaultScreenApisStore.saveProfileBuilderData({
        institutionId: 'inst-1',
        version: 1,
        puckBlocks: { root: {}, evil: { type: 'hero', html: '<script>alert(1)</script>' } },
        published: false,
        versions: [],
        updatedAt: new Date().toISOString(),
      })
    ).toThrow('GUARDRAIL_VIOLATION');

    // Valid save
    const saved = defaultScreenApisStore.saveProfileBuilderData({
      institutionId: 'inst-1',
      version: 1,
      puckBlocks: { root: { title: 'Institutional Research Archive' }, hero: { type: 'hero' } },
      published: false,
      versions: [],
      updatedAt: new Date().toISOString(),
    });
    expect(saved.institutionId).toBe('inst-1');

    // Publish versions snapshot
    const published = defaultScreenApisStore.publishProfileBuilder('inst-1', {
      publishedBy: 'admin-pooja',
      changelog: 'Initial approved campus portal',
    });
    expect(published.published).toBe(true);
    expect(published.version).toBe(2);
    expect(defaultScreenApisStore.getProfileBuilderVersions('inst-1')).toHaveLength(1);

    // Rollback restores version 1
    const rolledBack = defaultScreenApisStore.rollbackProfileBuilder('inst-1', 1);
    expect(rolledBack.version).toBe(3);
    expect(rolledBack.puckBlocks).toEqual(saved.puckBlocks);
  });

  it('P4-T07: computes research dashboard metrics and outputs NAAC/NIRF CSV export', () => {
    const metrics = defaultScreenApisStore.getInstitutionResearchMetrics('inst-iit');
    expect(metrics.totalPublications).toBeGreaterThan(0);
    expect(metrics.averageQrateScore).toBeGreaterThan(80);
    expect(metrics.openAccessRatio).toBeGreaterThan(0);
    expect(metrics.byDepartment.length).toBeGreaterThan(0);
    expect(metrics.byYear.length).toBeGreaterThan(0);

    const csv = defaultScreenApisStore.getInstitutionResearchExport('inst-iit');
    expect(csv).toContain('Sl No,Title,Authors,Department,Publication Type,Identifier,DOI,Year,Qrate Score,Qrate Band,Open Access,Citations');
    expect(csv).toContain('Quantum Key Distribution');
  });

  it('P5-T04: attaches broadcast media and retrieves video transcript & audio summary', () => {
    expect(defaultScreenApisStore.getBroadcastMedia('bcast-1')).toBeNull();

    const media = defaultScreenApisStore.saveBroadcastMedia('bcast-1', {
      videoUrl: 'https://cdn.waims.org/broadcasts/bcast-1/master.mp4',
      youtubeUrl: 'https://youtube.com/watch?v=sample123',
      durationSeconds: 1840,
      transcript: 'Welcome to WAIMS Academic Broadcast Series with leading scholars.',
      chapters: [
        { timeSeconds: 0, title: 'Introduction & Key Findings' },
        { timeSeconds: 600, title: 'Methodological Rigour' },
      ],
      audioSummaryUrl: 'https://cdn.waims.org/broadcasts/bcast-1/summary.mp3',
      audioSummaryDurationSeconds: 180,
      keyTakeaways: ['Quantum cryptography in urban grids', 'Error rate reduced by 14%'],
      status: 'ready',
    });

    expect(media.broadcastId).toBe('bcast-1');
    expect(media.chapters).toHaveLength(2);
    expect(media.keyTakeaways).toHaveLength(2);

    const retrieved = defaultScreenApisStore.getBroadcastMedia('bcast-1');
    expect(retrieved?.audioSummaryUrl).toBe('https://cdn.waims.org/broadcasts/bcast-1/summary.mp3');
  });

  it('P5-T09: manages press release order flow, editor review status, and NewsArticle JSON-LD', () => {
    expect(defaultScreenApisStore.getPressReleases()).toHaveLength(0);

    // Order flow
    const pr = defaultScreenApisStore.orderPressRelease({
      bookId: 'book-101',
      headline: 'Major New Academic Monograph Published by WAIMS Press',
      body: 'Comprehensive study released today across global open-access repositories.',
      targetOutlets: ['PTI', 'ANI', 'The Hindu Academia'],
      paymentMethod: 'razorpay',
    });
    expect(pr.status).toBe('ordered');

    // Fetch with JSON-LD
    const item = defaultScreenApisStore.getPressReleaseById(pr.id);
    expect(item?.newsArticleJsonLd).toBeDefined();
    expect((item?.newsArticleJsonLd as any)['@type']).toBe('NewsArticle');

    // Status transition
    const reviewed = defaultScreenApisStore.updatePressReleaseStatus(pr.id, 'approved', {
      editorNotes: 'Verified embargo date and scholarly citations.',
      reviewedBy: 'senior_editor_1',
    });
    expect(reviewed?.status).toBe('approved');
    expect(reviewed?.editorNotes).toContain('embargo date');
  });

  it('P6-T05: handles copyright registration requests, tracking updates, and legal disclaimer', () => {
    expect(defaultScreenApisStore.getCopyright('book-101')).toBeNull();

    const cr = defaultScreenApisStore.submitCopyright('book-101');
    expect(cr.status).toBe('submitted');
    expect(cr.diaryNumber?.startsWith('IN-ROC-')).toBe(true);
    expect(cr.disclaimer).toContain('copyright remains exclusively with the author');
    expect(cr.documentsChecklist.authorNoc).toBe(true);

    // Update tracking
    const updated = defaultScreenApisStore.updateCopyrightTracking('book-101', {
      status: 'registered',
      certificateUrl: 'https://cdn.waims.org/certificates/cr-book-101.pdf',
      statusNotes: 'ROC certificate granted under Section 45 of Copyright Act.',
    });
    expect(updated?.status).toBe('registered');
    expect(updated?.certificateUrl).toBeDefined();
    expect(updated?.trackingHistory.length).toBe(2);
  });

  it('P7-T09: manages periodical issues with articles and calls for papers', () => {
    expect(defaultScreenApisStore.getPeriodicalIssues('journal-1')).toEqual([]);
    expect(defaultScreenApisStore.getCallForPapers('journal-1')).toEqual([]);

    const issue = defaultScreenApisStore.createPeriodicalIssue('journal-1', {
      volume: 12,
      issueNumber: 3,
      title: 'Special Issue on Computational Humanities',
      theme: 'Digital Archival and LLM Preservations',
      publicationDate: '2026-12-01',
      issn: '2345-6789',
      articles: [
        {
          title: 'Preserving Manuscript Folios Using Vision-Language Architectures',
          authors: ['Dr. A. Verma', 'Prof. S. Sengupta'],
          doi: '10.1000/182/art-01',
          pages: '1-24',
        },
      ],
      status: 'published',
    });
    expect(issue.articlesCount).toBe(1);
    expect(defaultScreenApisStore.getPeriodicalIssues('journal-1')).toHaveLength(1);

    const cfp = defaultScreenApisStore.createCallForPapers('journal-1', {
      title: 'Call for Papers: Winter 2026 Issue on Indigenous Knowledge Systems',
      description: 'Inviting original research submissions on indigenous knowledge systems and digital heritage.',
      topics: ['Indigenous Studies', 'Digital Epistemology', 'Linguistic Informatics'],
      deadline: '2026-12-31',
      submissionGuidelines: 'APA 7th edition formatting with double-blind review.',
      guestEditors: ['Prof. N. Kulkarni'],
    });
    expect(cfp.status).toBe('open');
    expect(defaultScreenApisStore.getCallForPapers('journal-1')).toHaveLength(1);
  });
});
