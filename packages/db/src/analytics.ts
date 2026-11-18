import { AnalyticsEvent, BookCounters } from '@waims/types';

// ==========================================
// 1. Bot Detection & Privacy Consent
// ==========================================

const BOT_PATTERNS = [
  /bot/i,
  /crawler/i,
  /spider/i,
  /crawling/i,
  /curl/i,
  /wget/i,
  /python-requests/i,
  /urllib/i,
  /aiohttp/i,
  /httpclient/i,
  /headlesschrome/i,
  /slurp/i,
  /facebookexternalhit/i,
  /mediapartners-google/i,
  /googlebot/i,
  /bingbot/i,
  /yandex/i,
  /duckduckbot/i,
  /baiduspider/i
];

export function isBotUserAgent(userAgent?: string | null): boolean {
  if (!userAgent || userAgent.trim().length === 0) return true;
  return BOT_PATTERNS.some(pattern => pattern.test(userAgent));
}

/**
 * P1-T17 (DPDP): optional analytics is OPT-IN. Consent comes only from the cookie set by the
 * site's consent banner (`waims_consent=v1.a1`); Do-Not-Track / Global Privacy Control always win.
 * No headers or no consent cookie means no consent.
 */
export const CONSENT_COOKIE = 'waims_consent';
export function hasTrackingConsent(headers?: { get: (name: string) => string | null }): boolean {
  if (!headers) return false;
  if (headers.get('dnt') === '1' || headers.get('sec-gpc') === '1') return false;
  const cookie = headers.get('cookie') || '';
  const m = cookie.match(/(?:^|;\s*)waims_consent=([^;]+)/);
  return m?.[1] === 'v1.a1';
}

// ==========================================
// 2. High-Performance Aggregation Engine
// ==========================================

export class AnalyticsEngine {
  private rawEvents: Array<AnalyticsEvent & { isBot: boolean; receivedAt: Date }> = [];
  private counters: Map<string, BookCounters> = new Map();

  public ingestEvent(
    event: AnalyticsEvent,
    meta?: { userAgent?: string; dnt?: boolean }
  ): { accepted: boolean; isBot: boolean } {
    const isBot = isBotUserAgent(meta?.userAgent);
    const hasConsent = meta?.dnt ? false : event.hasConsent;

    // Record event
    this.rawEvents.push({
      ...event,
      hasConsent,
      isBot,
      receivedAt: new Date()
    });

    // If not a bot, immediately increment live counters in real time
    if (!isBot) {
      this.incrementCounter(event);
    }

    return { accepted: true, isBot };
  }

  public ingestBatch(
    events: AnalyticsEvent[],
    meta?: { userAgent?: string; dnt?: boolean }
  ): { acceptedCount: number; droppedBots: number } {
    const isBot = isBotUserAgent(meta?.userAgent);
    let acceptedCount = 0;
    let droppedBots = 0;

    for (const evt of events) {
      this.ingestEvent(evt, meta);
      if (isBot) {
        droppedBots++;
      } else {
        acceptedCount++;
      }
    }

    return { acceptedCount, droppedBots };
  }

  private incrementCounter(event: AnalyticsEvent): void {
    const bookId = event.bookId;
    const current = this.counters.get(bookId) || {
      bookId,
      views: 0,
      readsStarted: 0,
      readsCompleted: 0,
      listenMinutes: 0,
      downloads: 0,
      shares: 0,
      lastUpdated: new Date().toISOString()
    };

    switch (event.eventType) {
      case 'page_view':
        current.views += 1;
        break;
      case 'read_started':
        current.readsStarted += 1;
        break;
      case 'read_completed':
        current.readsCompleted += 1;
        break;
      case 'listen_minutes':
        current.listenMinutes += event.listenMinutes || 1;
        break;
      case 'listen_started':
        current.listenMinutes += 0.5;
        break;
      case 'download':
        current.downloads += 1;
        break;
      case 'share':
        current.shares += 1;
        break;
    }

    current.lastUpdated = new Date().toISOString();
    this.counters.set(bookId, current);
  }

  public getBookCounters(bookId: string): BookCounters {
    return (
      this.counters.get(bookId) || {
        bookId,
        views: 0,
        readsStarted: 0,
        readsCompleted: 0,
        listenMinutes: 0,
        downloads: 0,
        shares: 0,
        lastUpdated: new Date().toISOString()
      }
    );
  }

  public runAggregationJob(): { processedEvents: number; activeBooks: number } {
    const totalEvents = this.rawEvents.length;
    const activeBooks = this.counters.size;

    // Prune raw events older than memory buffer (e.g. keep last 10,000 in memory)
    if (this.rawEvents.length > 10000) {
      this.rawEvents = this.rawEvents.slice(-5000);
    }

    return {
      processedEvents: totalEvents,
      activeBooks
    };
  }

  public reset(): void {
    this.rawEvents = [];
    this.counters.clear();
  }
}

export const defaultAnalyticsEngine = new AnalyticsEngine();

// ==========================================
// 3. Client Helper SDK
// ==========================================

export interface AnalyticsClientConfig {
  endpoint?: string;
  flushIntervalMs?: number;
  maxBatchSize?: number;
}

export class AnalyticsClient {
  private buffer: AnalyticsEvent[] = [];
  private endpoint: string;
  private flushIntervalMs: number;
  private maxBatchSize: number;
  private timer: NodeJS.Timeout | null = null;

  constructor(config?: AnalyticsClientConfig) {
    this.endpoint = config?.endpoint || '/api/analytics/events';
    this.flushIntervalMs = config?.flushIntervalMs || 5000;
    this.maxBatchSize = config?.maxBatchSize || 20;
  }

  public track(event: AnalyticsEvent): void {
    this.buffer.push(event);

    if (this.buffer.length >= this.maxBatchSize) {
      this.flush();
    } else if (!this.timer) {
      this.timer = setTimeout(() => this.flush(), this.flushIntervalMs);
    }
  }

  public async flush(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    if (this.buffer.length === 0) return;

    const payload = [...this.buffer];
    this.buffer = [];

    try {
      if (typeof window !== 'undefined' && navigator.sendBeacon) {
        const blob = new Blob([JSON.stringify({ events: payload })], {
          type: 'application/json'
        });
        navigator.sendBeacon(this.endpoint, blob);
      } else {
        await fetch(this.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ events: payload })
        });
      }
    } catch {
      // Re-queue events on transient failure
      this.buffer.push(...payload);
    }
  }
}
