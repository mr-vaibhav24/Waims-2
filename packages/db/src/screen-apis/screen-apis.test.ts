import { describe, it, expect } from 'vitest';
import { defaultScreenApisStore } from './store';

describe('Task F5 Screen APIs Store', () => {
  it('P3-T05: retrieves and orders audio add-on packages', () => {
    const addons = defaultScreenApisStore.getAudioAddons('book-101');
    expect(addons.length).toBe(3);
    const ordered = defaultScreenApisStore.orderAudioAddon('book-101', 'ai_narration');
    expect(ordered.status).toBe('ordered');
  });

  it('P3-T07: handles book review submission, retrieval, and admin moderation', () => {
    const review = defaultScreenApisStore.submitReview('book-101', 'user-1', 'Pooja', {
      rating: 5,
      title: 'Remarkable research',
      body: 'Essential reading for scholars and practitioners in this field.'
    });
    expect(review.status).toBe('pending');
    expect(defaultScreenApisStore.listPendingReviews().length).toBeGreaterThanOrEqual(1);

    const moderated = defaultScreenApisStore.moderateReview(review.id, 'approved');
    expect(moderated?.status).toBe('approved');

    const bookStats = defaultScreenApisStore.getBookReviews('book-101');
    expect(bookStats.totalCount).toBeGreaterThanOrEqual(1);
    expect(bookStats.averageRating).toBe(5);
  });

  it('P3-T08: retrieves audio badges', () => {
    const badge = defaultScreenApisStore.getAudioBadge('book-sample-1');
    expect(badge.hasAudio).toBe(true);
    expect(badge.format).toBe('ai');
  });

  it('P4-T04: reviews and updates chapter submission in institution', () => {
    const res = defaultScreenApisStore.reviewChapterAction('inst-1', {
      chapterId: 'ch-1',
      action: 'approve'
    });
    expect(res.ok).toBe(true);
    expect(res.action).toBe('approve');
  });

  it('P4-T06: provides and stores profile builder data (Puck)', () => {
    const data = defaultScreenApisStore.getProfileBuilderData('inst-1');
    expect(data.institutionId).toBe('inst-1');
    expect(data.published).toBe(true);
  });

  it('P5-T09: manages press release add-on generation and listing', () => {
    const pr = defaultScreenApisStore.createPressRelease({
      bookId: 'book-101',
      headline: 'Major New Academic Monograph Published by WAIMS Press',
      body: 'Comprehensive study released today across global open-access repositories.',
      targetOutlets: ['PTI', 'ANI', 'The Hindu Academia'],
      status: 'ordered'
    });
    expect(pr.id.startsWith('pr-')).toBe(true);
    expect(defaultScreenApisStore.getPressReleases().length).toBeGreaterThanOrEqual(1);
  });

  it('P6-T05: handles copyright registration requests with diary numbers', () => {
    const cr = defaultScreenApisStore.submitCopyright('book-101');
    expect(cr.status).toBe('submitted');
    expect(cr.diaryNumber?.startsWith('IN-ROC-')).toBe(true);
  });

  it('P7-T09: provides periodical issues and calls for papers', () => {
    const issues = defaultScreenApisStore.getPeriodicalIssues('journal-1');
    expect(issues.length).toBeGreaterThanOrEqual(1);
    const cfps = defaultScreenApisStore.getCallForPapers('journal-1');
    expect(cfps.length).toBeGreaterThanOrEqual(1);
    expect(cfps[0].status).toBe('open');
  });
});

