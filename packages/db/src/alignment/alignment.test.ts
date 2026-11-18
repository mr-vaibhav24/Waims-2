import { describe, it, expect, beforeEach } from 'vitest';
import { AlignmentStore } from './store';
import { defaultAuditStore } from '../audit';
import type { UserContext, ChapterAlignmentResult, QualityReport } from '@waims/types';

describe('P3-T03 · Forced Alignment Store & Read-Along Timings', () => {
  let store: AlignmentStore;

  const authorActor: UserContext = {
    id: 'user-author-789',
    role: 'author',
  };

  beforeEach(() => {
    store = new AlignmentStore();
  });

  it('stores chapter alignment and verifies signed timing URL verification', async () => {
    const bookId = 'book-timing-1';
    const chapterId = 'ch-01';

    const result: ChapterAlignmentResult = {
      chapterId,
      totalDurationSeconds: 24.5,
      qualityScore: 0.94,
      flaggedForReview: false,
      reviewReasons: [],
      sentences: [
        {
          pageId: 'p-1',
          sentenceId: 's-1',
          text: 'Deep learning models process acoustic signals.',
          start: 0.0,
          end: 3.2,
          words: [
            { pageId: 'p-1', sentenceId: 's-1', wordIndex: 0, word: 'Deep', start: 0.0, end: 0.5 },
            { pageId: 'p-1', sentenceId: 's-1', wordIndex: 1, word: 'learning', start: 0.5, end: 1.1 },
            { pageId: 'p-1', sentenceId: 's-1', wordIndex: 2, word: 'models', start: 1.1, end: 1.7 },
            { pageId: 'p-1', sentenceId: 's-1', wordIndex: 3, word: 'process', start: 1.7, end: 2.3 },
            { pageId: 'p-1', sentenceId: 's-1', wordIndex: 4, word: 'acoustic', start: 2.3, end: 2.9 },
            { pageId: 'p-1', sentenceId: 's-1', wordIndex: 5, word: 'signals', start: 2.9, end: 3.2 },
          ],
        },
      ],
    };

    const qualityReport: QualityReport = {
      qualityScore: 0.94,
      passed: true,
      flaggedForReview: false,
      medianWordErrorMs: 42.0,
      issues: [],
      recommendation: 'Ready for read-along playback',
    };

    const stored = await store.storeAlignment(bookId, chapterId, result, qualityReport, authorActor);
    expect(stored.chapterId).toBe(chapterId);
    expect(stored.qualityReport.passed).toBe(true);

    // Verify Signed Timing URL
    const signedUrl = store.generateSignedTimingUrl(bookId, chapterId, 900);
    expect(signedUrl).toContain('/api/audio/books/book-timing-1/timings/ch-01?');

    const url = new URL(`http://localhost${signedUrl}`);
    const expires = parseInt(url.searchParams.get('expires')!, 10);
    const sig = url.searchParams.get('sig')!;

    expect(store.verifySignedTimingUrl(bookId, chapterId, expires, sig)).toBe(true);

    // Tampered signature must fail
    const tamperedSig = sig.slice(0, -2) + (sig.endsWith('0') ? '1' : '0');
    expect(store.verifySignedTimingUrl(bookId, chapterId, expires, tamperedSig)).toBe(false);

    // Expired signature must fail
    const pastExpires = Math.floor(Date.now() / 1000) - 60;
    expect(store.verifySignedTimingUrl(bookId, chapterId, pastExpires, sig)).toBe(false);
  });

  it('flags low-quality chapters (<0.70) and logs alignment_flagged audit action', async () => {
    const bookId = 'book-low-q';
    const chapterId = 'ch-bad';

    const lowQResult: ChapterAlignmentResult = {
      chapterId,
      totalDurationSeconds: 15.0,
      qualityScore: 0.58,
      flaggedForReview: true,
      reviewReasons: ['Low audio coverage ratio: text only covers 45.0% of audio'],
      sentences: [],
    };

    const lowQReport: QualityReport = {
      qualityScore: 0.58,
      passed: false,
      flaggedForReview: true,
      medianWordErrorMs: 145.0,
      issues: ['Low audio coverage ratio', 'Median error exceeds 120ms limit'],
      recommendation: 'Flagged for re-alignment or manual editorial inspection before public release',
    };

    await store.storeAlignment(bookId, chapterId, lowQResult, lowQReport, authorActor);

    const audits = defaultAuditStore.query({ entityType: 'chapter_alignment' });
    const flaggedAudit = audits.find(
      (a) => a.action === 'alignment_flagged' && a.entityId === `${bookId}:${chapterId}`
    );
    expect(flaggedAudit).toBeDefined();
    const meta = JSON.parse(flaggedAudit?.metadataJson || '{}');
    expect(meta.qualityScore).toBe(0.58);
  });
});
