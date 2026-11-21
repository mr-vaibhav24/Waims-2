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
    // Respect the reader's choice (consent banner / Do-Not-Track): without consent nothing is stored or counted.
    if (!hasConsent) return { accepted: false, isBot };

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
      const r = this.ingestEvent(evt, meta);
      if (!r.accepted) continue;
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

  /**
   * P3-T09-S3: Computes author analytics metrics, Bento summary, daily trend series,
   * per-publication breakdowns, and traffic sources for Claude's author analytics UI.
   */
  public getAuthorAnalyticsSeries(
    authorId: string,
    days: number = 30,
    authorPublications: Array<{ id: string; title: string }> = []
  ) {
    const pubIds = new Set(authorPublications.map((p) => p.id));
    // Fail closed: only this author's own publications count. No publications -> nothing (never everyone's data).
    const isAuthorBook = (bookId: string) => pubIds.has(bookId);

    // Calculate dates
    const now = new Date();
    const dailyMap = new Map<string, { views: number; reads: number; completions: number; listenMinutes: number }>();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86_400_000).toISOString().slice(0, 10);
      dailyMap.set(d, { views: 0, reads: 0, completions: 0, listenMinutes: 0 });
    }

    let totalViews = 0;
    let totalReads = 0;
    let totalCompletions = 0;
    let totalListenMinutes = 0;
    let totalDownloads = 0;
    let totalShares = 0;

    // Collate from live counters
    const pubStats = new Map<string, { title: string; views: number; reads: number; completions: number; listenMinutes: number; downloads: number }>();
    for (const pub of authorPublications) {
      pubStats.set(pub.id, { title: pub.title, views: 0, reads: 0, completions: 0, listenMinutes: 0, downloads: 0 });
    }

    for (const [bookId, c] of this.counters.entries()) {
      if (isAuthorBook(bookId)) {
        totalViews += c.views;
        totalReads += c.readsStarted;
        totalCompletions += c.readsCompleted;
        totalListenMinutes += c.listenMinutes;
        totalDownloads += c.downloads;
        totalShares += c.shares;

        const current = pubStats.get(bookId) ?? { title: bookId, views: 0, reads: 0, completions: 0, listenMinutes: 0, downloads: 0 };
        current.views += c.views;
        current.reads += c.readsStarted;
        current.completions += c.readsCompleted;
        current.listenMinutes += c.listenMinutes;
        current.downloads += c.downloads;
        pubStats.set(bookId, current);
      }
    }

    // Collate raw events into daily bins
    for (const ev of this.rawEvents) {
      if (!ev.isBot && isAuthorBook(ev.bookId)) {
        const dateKey = ev.receivedAt.toISOString().slice(0, 10);
        const day = dailyMap.get(dateKey);
        if (day) {
          switch (ev.eventType) {
            case 'page_view':
              day.views += 1;
              break;
            case 'read_started':
              day.reads += 1;
              break;
            case 'read_completed':
              day.completions += 1;
              break;
            case 'listen_minutes':
              day.listenMinutes += ev.listenMinutes || 1;
              break;
          }
        }
      }
    }

    const dailySeries = Array.from(dailyMap.entries()).map(([date, stats]) => ({
      date,
      ...stats,
    }));

    const completionRatePct = totalReads > 0 ? Math.min(100, Math.round((totalCompletions / totalReads) * 100)) : 0;

    return {
      authorId,
      days,
      summary: {
        totalViews,
        totalReads,
        totalCompletions,
        completionRatePct,
        totalListenMinutes: Number(totalListenMinutes.toFixed(1)),
        totalDownloads,
        totalShares,
      },
      dailySeries,
      publications: Array.from(pubStats.entries()).map(([publicationId, stats]) => ({
        publicationId,
        ...stats,
      })),
      // Not tracked yet: no referrer data is collected, so return nothing rather than made-up shares.
      trafficSources: [] as Array<{ source: string; percentage: number }>,
    };
  }

  /**
   * P3-T09-S3: Generates an RFC 4180 compliant CSV export for author analytics.
   */
  public getAuthorAnalyticsCsv(
    authorId: string,
    days: number = 30,
    authorPublications: Array<{ id: string; title: string }> = []
  ): string {
    const data = this.getAuthorAnalyticsSeries(authorId, days, authorPublications);
    const rows = ['Date,Views,Reads Started,Reads Completed,Listen Minutes'];
    for (const d of data.dailySeries) {
      rows.push(`"${d.date}",${d.views},${d.reads},${d.completions},${d.listenMinutes}`);
    }
    rows.push('');
    rows.push('Publication ID,Title,Total Views,Total Reads,Total Completions,Listen Minutes,Downloads');
    for (const p of data.publications) {
      const escapedTitle = p.title.replace(/"/g, '""');
      rows.push(`"${p.publicationId}","${escapedTitle}",${p.views},${p.reads},${p.completions},${p.listenMinutes},${p.downloads}`);
    }
    return rows.join('\r\n');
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

const g_analytics = globalThis as unknown as { __waimsAnalyticsEngine?: AnalyticsEngine };
export const defaultAnalyticsEngine: AnalyticsEngine = (g_analytics.__waimsAnalyticsEngine ??= new AnalyticsEngine());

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
