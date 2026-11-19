import { describe, it, expect, beforeEach } from 'vitest';
import { defaultScreenApisStore } from '@waims/db';

describe('P4-T04: Institution admin manuscript review desk', () => {
  const instId = 'inst-test-p4-t04';

  beforeEach(() => {
    defaultScreenApisStore.clear();
  });

  it('loads chapter queue, processes approvals, and logs immutable audit trail', () => {
    // 1. Initial queue loading
    const queue = defaultScreenApisStore.getInstitutionChapters(instId);
    expect(queue.length).toBeGreaterThanOrEqual(3);
    const first = queue[0];
    expect(first?.status).toBe('pending');
    expect(first?.chapterNumber).toBe(1);

    // 2. Approve chapter
    const actionResult = defaultScreenApisStore.reviewChapterAction(instId, {
      chapterId: first!.id,
      action: 'approve',
      feedback: 'All references and methodological frameworks verified.',
    });
    expect(actionResult.ok).toBe(true);
    expect(actionResult.action).toBe('approve');

    // Verify updated status in queue
    const updatedQueue = defaultScreenApisStore.getInstitutionChapters(instId);
    const updatedFirst = updatedQueue.find((c) => c.id === first!.id);
    expect(updatedFirst?.status).toBe('approved');

    // 3. Verify audit history entry
    const history = defaultScreenApisStore.getChapterReviewHistory(instId);
    expect(history).toHaveLength(1);
    expect(history[0]?.action).toBe('approve');
    expect(history[0]?.feedback).toContain('references and methodological');
    expect(history[0]?.auditedAt).toBeDefined();
  });

  it('handles chapter reordering and preserves new order sequence', () => {
    const queue = defaultScreenApisStore.getInstitutionChapters(instId);
    const chap1 = queue[0];
    const chap2 = queue[1];
    expect(chap1?.id).toBe('chap-101');
    expect(chap2?.id).toBe('chap-102');

    // Reorder chapter 101 to position 2
    defaultScreenApisStore.reviewChapterAction(instId, {
      chapterId: 'chap-101',
      action: 'reorder',
      newOrder: 2,
      feedback: 'Moved chapter 1 after chapter 2',
    });

    const history = defaultScreenApisStore.getChapterReviewHistory(instId);
    expect(history[0]?.action).toBe('reorder');
    expect(history[0]?.newOrder).toBe(2);

    const reorderedQueue = defaultScreenApisStore.getInstitutionChapters(instId);
    const target = reorderedQueue.find((c) => c.id === 'chap-101');
    expect(target?.chapterNumber).toBe(2);
  });

  it('records trim and revision requests with detailed feedback in audit timeline', () => {
    defaultScreenApisStore.reviewChapterAction(instId, {
      chapterId: 'chap-103',
      action: 'trim',
      feedback: 'Trim redundant introductory remarks on pages 3-4.',
    });

    defaultScreenApisStore.reviewChapterAction(instId, {
      chapterId: 'chap-103',
      action: 'request_revision',
      feedback: 'Please expand on section 4.2 with empirical validation tables.',
    });

    const history = defaultScreenApisStore.getChapterReviewHistory(instId);
    expect(history).toHaveLength(2);
    expect(history[0]?.action).toBe('trim');
    expect(history[1]?.action).toBe('request_revision');
    expect(history[1]?.feedback).toContain('empirical validation');

    const queue = defaultScreenApisStore.getInstitutionChapters(instId);
    const chap3 = queue.find((c) => c.id === 'chap-103');
    expect(chap3?.status).toBe('revision_requested');
  });
});
