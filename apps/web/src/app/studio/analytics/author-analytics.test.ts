import { describe, it, expect, beforeEach } from 'vitest';
import { AnalyticsEngine } from '@waims/db';

describe('P3-T09 Author Analytics Dashboard & Export', () => {
  let engine: AnalyticsEngine;
  const authorId = 'author-456';
  const myBooks = [
    { id: 'book-001', title: 'The Silent Valley' },
    { id: 'book-002', title: 'Whispering Winds' }
  ];
  const otherBooks = [
    { id: 'book-999', title: 'Secret Stranger Book' }
  ];

  beforeEach(() => {
    engine = new AnalyticsEngine();
    // Ingest events for author's books
    engine.ingestBatch(
      [
        { eventType: 'page_view', bookId: 'book-001', hasConsent: true },
        { eventType: 'page_view', bookId: 'book-001', hasConsent: true },
        { eventType: 'read_started', bookId: 'book-001', hasConsent: true },
        { eventType: 'read_completed', bookId: 'book-001', hasConsent: true },
        { eventType: 'listen_minutes', bookId: 'book-001', hasConsent: true, listenMinutes: 5 },
        { eventType: 'download', bookId: 'book-002', hasConsent: true },
        // Other author's book
        { eventType: 'page_view', bookId: 'book-999', hasConsent: true }
      ],
      { userAgent: 'Mozilla/5.0 Chrome/131.0.0.0' }
    );
  });

  it('computes Bento summary metrics accurately for author publications', () => {
    const data30 = engine.getAuthorAnalyticsSeries(authorId, 30, myBooks);
    expect(data30.summary.totalViews).toBe(2);
    expect(data30.summary.totalReads).toBe(1);
    expect(data30.summary.totalCompletions).toBe(1);
    expect(data30.summary.completionRatePct).toBe(100);
    expect(data30.summary.totalListenMinutes).toBe(5);
    expect(data30.summary.totalDownloads).toBe(1);

    // Fail-closed check: Book 999 must NOT be counted in author's metrics
    const pubIds = data30.publications.map((p) => p.publicationId);
    expect(pubIds).toContain('book-001');
    expect(pubIds).toContain('book-002');
    expect(pubIds).not.toContain('book-999');
  });

  it('supports 7, 30, and 90 day timeframe series', () => {
    const data7 = engine.getAuthorAnalyticsSeries(authorId, 7, myBooks);
    expect(data7.dailySeries.length).toBe(7);

    const data30 = engine.getAuthorAnalyticsSeries(authorId, 30, myBooks);
    expect(data30.dailySeries.length).toBe(30);

    const data90 = engine.getAuthorAnalyticsSeries(authorId, 90, myBooks);
    expect(data90.dailySeries.length).toBe(90);
  });

  it('generates compliant CSV export with headers, daily trends, and publication table', () => {
    const csv = engine.getAuthorAnalyticsCsv(authorId, 30, myBooks);
    expect(csv).toContain('Date,Views,Reads Started,Reads Completed,Listen Minutes');
    expect(csv).toContain('Publication ID,Title,Total Views,Total Reads,Total Completions,Listen Minutes,Downloads');
    expect(csv).toContain('"book-001","The Silent Valley"');
    expect(csv).toContain('"book-002","Whispering Winds"');
    expect(csv).not.toContain('book-999');
  });

  it('fails closed when author has no publications', () => {
    const empty = engine.getAuthorAnalyticsSeries(authorId, 30, []);
    expect(empty.summary.totalViews).toBe(0);
    expect(empty.publications.length).toBe(0);
  });
});
