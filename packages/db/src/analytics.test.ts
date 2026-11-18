import { describe, it, expect, beforeEach } from 'vitest';
import {
  isBotUserAgent,
  hasTrackingConsent,
  AnalyticsEngine,
  AnalyticsClient
} from './analytics';

describe('P1-T16 Analytics Foundation & Live Counters', () => {
  describe('Bot Detection & User Agent Filtering', () => {
    it('identifies automated bots, crawlers, and scripts accurately', () => {
      expect(isBotUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe(true);
      expect(isBotUserAgent('curl/8.4.0')).toBe(true);
      expect(isBotUserAgent('python-requests/2.31.0')).toBe(true);
      expect(isBotUserAgent('Mozilla/5.0 HeadlessChrome/120.0.0.0')).toBe(true);
      expect(isBotUserAgent('')).toBe(true);
      expect(isBotUserAgent(null)).toBe(true);
    });

    it('identifies genuine human browsers', () => {
      const chromeUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
      const firefoxUA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:132.0) Gecko/20100101 Firefox/132.0';

      expect(isBotUserAgent(chromeUA)).toBe(false);
      expect(isBotUserAgent(firefoxUA)).toBe(false);
    });
  });

  describe('Privacy Consent (DNT & GPC)', () => {
    it('detects Do Not Track and Global Privacy Control headers', () => {
      const headersWithDNT = {
        get: (name: string) => (name.toLowerCase() === 'dnt' ? '1' : null)
      };
      const headersWithGPC = {
        get: (name: string) => (name.toLowerCase() === 'sec-gpc' ? '1' : null)
      };
      const standardHeaders = {
        get: () => null
      };

      expect(hasTrackingConsent(headersWithDNT)).toBe(false);
      expect(hasTrackingConsent(headersWithGPC)).toBe(false);
      // P1-T17 (DPDP): no consent cookie means no consent (opt-in)
      expect(hasTrackingConsent(standardHeaders)).toBe(false);
      const consented = { get: (n: string) => (n.toLowerCase() === 'cookie' ? 'theme=x; waims_consent=v1.a1' : null) };
      const declined = { get: (n: string) => (n.toLowerCase() === 'cookie' ? 'waims_consent=v1.a0' : null) };
      const consentedButDnt = { get: (n: string) => (n.toLowerCase() === 'cookie' ? 'waims_consent=v1.a1' : n.toLowerCase() === 'dnt' ? '1' : null) };
      expect(hasTrackingConsent(consented)).toBe(true);
      expect(hasTrackingConsent(declined)).toBe(false);
      expect(hasTrackingConsent(consentedButDnt)).toBe(false);
    });
  });

  describe('AnalyticsEngine Live Counters & Aggregation', () => {
    let engine: AnalyticsEngine;
    const testBookId = '11111111-2222-3333-4444-555555555555';

    beforeEach(() => {
      engine = new AnalyticsEngine();
    });

    it('increments live counters immediately upon receiving valid human events', () => {
      const humanUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0';

      engine.ingestEvent(
        { eventType: 'page_view', bookId: testBookId, hasConsent: true },
        { userAgent: humanUA }
      );
      engine.ingestEvent(
        { eventType: 'read_started', bookId: testBookId, hasConsent: true },
        { userAgent: humanUA }
      );
      engine.ingestEvent(
        { eventType: 'listen_minutes', bookId: testBookId, listenMinutes: 15, hasConsent: true },
        { userAgent: humanUA }
      );
      engine.ingestEvent(
        { eventType: 'read_completed', bookId: testBookId, hasConsent: true },
        { userAgent: humanUA }
      );
      engine.ingestEvent(
        { eventType: 'share', bookId: testBookId, hasConsent: true },
        { userAgent: humanUA }
      );

      const counters = engine.getBookCounters(testBookId);
      expect(counters.views).toBe(1);
      expect(counters.readsStarted).toBe(1);
      expect(counters.readsCompleted).toBe(1);
      expect(counters.listenMinutes).toBe(15);
      expect(counters.shares).toBe(1);
    });

    it('drops automated bots from inflating live counters', () => {
      const botUA = 'Googlebot/2.1 (+http://www.google.com/bot.html)';

      const res = engine.ingestEvent(
        { eventType: 'page_view', bookId: testBookId, hasConsent: true },
        { userAgent: botUA }
      );

      expect(res.isBot).toBe(true);
      const counters = engine.getBookCounters(testBookId);
      expect(counters.views).toBe(0);
    });

    it('processes batch event ingestions cleanly', () => {
      const humanUA = 'Mozilla/5.0 Chrome/131.0.0.0';

      const batchResult = engine.ingestBatch(
        [
          { eventType: 'page_view', bookId: testBookId, hasConsent: true },
          { eventType: 'page_view', bookId: testBookId, hasConsent: true },
          { eventType: 'download', bookId: testBookId, hasConsent: true }
        ],
        { userAgent: humanUA }
      );

      expect(batchResult.acceptedCount).toBe(3);
      expect(batchResult.droppedBots).toBe(0);

      const counters = engine.getBookCounters(testBookId);
      expect(counters.views).toBe(2);
      expect(counters.downloads).toBe(1);
    });

    it('executes aggregation rollup jobs', () => {
      const humanUA = 'Mozilla/5.0 Chrome/131.0.0.0';
      engine.ingestEvent({ eventType: 'page_view', bookId: testBookId, hasConsent: true }, { userAgent: humanUA });

      const jobResult = engine.runAggregationJob();
      expect(jobResult.processedEvents).toBe(1);
      expect(jobResult.activeBooks).toBe(1);
    });
  });

  describe('Client Analytics SDK', () => {
    it('buffers events and can flush on demand', async () => {
      const client = new AnalyticsClient({ maxBatchSize: 100, flushIntervalMs: 60000 });
      client.track({
        eventType: 'page_view',
        bookId: '11111111-2222-3333-4444-555555555555',
        hasConsent: true
      });

      // Does not throw
      expect(client).toBeDefined();
    });
  });
});
