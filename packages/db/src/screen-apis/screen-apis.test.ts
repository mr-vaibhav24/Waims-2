import { describe, it, expect, beforeEach } from 'vitest';
import { defaultScreenApisStore } from './store';

describe('Task F5 Screen APIs Store', () => {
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

  it('P4-T06: provides honest null on empty and stores profile builder data (Puck)', () => {
    // Empty state returns null
    expect(defaultScreenApisStore.getProfileBuilderData('inst-1')).toBeNull();

    const saved = defaultScreenApisStore.saveProfileBuilderData({
      institutionId: 'inst-1',
      version: 1,
      puckBlocks: { root: { title: 'Institutional Research Archive' } },
      published: true,
      updatedAt: new Date().toISOString(),
    });
    expect(saved.institutionId).toBe('inst-1');
    expect(defaultScreenApisStore.getProfileBuilderData('inst-1')?.published).toBe(true);
  });

  it('P5-T09: manages press release add-on generation and listing', () => {
    const initialCount = defaultScreenApisStore.getPressReleases().length;

    const pr = defaultScreenApisStore.createPressRelease({
      bookId: 'book-101',
      headline: 'Major New Academic Monograph Published by WAIMS Press',
      body: 'Comprehensive study released today across global open-access repositories.',
      targetOutlets: ['PTI', 'ANI', 'The Hindu Academia'],
      status: 'ordered',
    });
    expect(pr.id.startsWith('pr-')).toBe(true);
    expect(defaultScreenApisStore.getPressReleases().length).toBe(initialCount + 1);
  });

  it('P6-T05: handles copyright registration requests with diary numbers', () => {
    expect(defaultScreenApisStore.getCopyright('book-101')).toBeNull();

    const cr = defaultScreenApisStore.submitCopyright('book-101');
    expect(cr.status).toBe('submitted');
    expect(cr.diaryNumber?.startsWith('IN-ROC-')).toBe(true);
    expect(defaultScreenApisStore.getCopyright('book-101')?.status).toBe('submitted');
  });

  it('P7-T09: provides honest empty lists and stores periodical issues and calls for papers', () => {
    // Empty state
    expect(defaultScreenApisStore.getPeriodicalIssues('journal-1')).toEqual([]);
    expect(defaultScreenApisStore.getCallForPapers('journal-1')).toEqual([]);

    defaultScreenApisStore.addPeriodicalIssue({
      id: 'iss-1',
      periodicalId: 'journal-1',
      volume: 1,
      issueNumber: 1,
      title: 'Inaugural Issue',
      publicationDate: '2026-12-01',
      articlesCount: 5,
    });
    expect(defaultScreenApisStore.getPeriodicalIssues('journal-1')).toHaveLength(1);

    defaultScreenApisStore.addCallForPapers({
      id: 'cfp-1',
      periodicalId: 'journal-1',
      title: 'Special Issue Call',
      description: 'Paper invitations',
      topics: ['AI', 'Humanities'],
      deadline: '2027-01-01',
      status: 'open',
    });
    expect(defaultScreenApisStore.getCallForPapers('journal-1')).toHaveLength(1);
  });

  it('P5-T04: loads broadcast episodes, finds by id/slug, and supports media upload', () => {
    defaultScreenApisStore.ensureSeeded();
    const episodes = defaultScreenApisStore.getBroadcastEpisodes();
    expect(episodes.length).toBeGreaterThanOrEqual(2);

    const first = episodes[0];
    expect(defaultScreenApisStore.getBroadcastEpisodeById(first.id)).toEqual(first);
    expect(defaultScreenApisStore.getBroadcastEpisodeById(first.slug)).toEqual(first);

    const uploaded = defaultScreenApisStore.uploadBroadcastMedia({
      title: 'Quantum Sensor Arrays in High Altitude Research',
      description: 'Recorded discussion on cryogenic sensor arrays deployed across Himalayan stations.',
      youtubeId: 'xyz123abc99',
      durationMinutes: 28,
      authorId: 'author-quantum-01',
      authorName: 'Dr. Rajiv Malhotra',
      authorDesignation: 'Principal Scientist, BARC',
      keyTakeaways: ['99.8% precision at -40C', 'Telemetry backhaul via NavIC satellite'],
      tags: ['Quantum', 'Physics'],
      chapters: [{ title: 'Overview', timestamp: '00:00', seconds: 0 }],
      transcript: 'Welcome to this technical session on quantum sensors in the Himalayas.',
    });

    expect(uploaded.id).toContain('broadcast-');
    expect(defaultScreenApisStore.getBroadcastEpisodeById(uploaded.id)).toBeDefined();
    expect(defaultScreenApisStore.getBroadcastEpisodes()[0].title).toBe('Quantum Sensor Arrays in High Altitude Research');
  });
});
