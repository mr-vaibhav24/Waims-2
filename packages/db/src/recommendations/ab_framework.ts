import crypto from 'node:crypto';
import type {
  RecommendationTrackingEvent,
  RecommendationStatsResponse,
} from '@waims/types';

export type RecommendationVariant = 'variant_A' | 'variant_B';

/**
 * Assigns a user or visitor session deterministically to variant_A or variant_B.
 * variant_A: Content-heavy algorithm (more_like_this vector similarity priority)
 * variant_B: Hybrid signals algorithm (reading signals + collaborative theme priority)
 */
export function assignVariant(userIdOrSessionId?: string): RecommendationVariant {
  if (!userIdOrSessionId) {
    return Math.random() < 0.5 ? 'variant_A' : 'variant_B';
  }

  const hash = crypto.createHash('sha256').update(userIdOrSessionId).digest('hex');
  const numericValue = parseInt(hash.slice(0, 8), 16);
  return numericValue % 2 === 0 ? 'variant_A' : 'variant_B';
}

export class ABTestingFramework {
  private events: RecommendationTrackingEvent[] = [];

  public logEvent(event: RecommendationTrackingEvent): void {
    this.events.push({
      ...event,
      timestamp: event.timestamp || new Date().toISOString(),
    });
  }

  public getStats(): RecommendationStatsResponse {
    let impA = 0;
    let clkA = 0;
    let impB = 0;
    let clkB = 0;

    const bookCounts = new Map<string, number>();

    for (const ev of this.events) {
      if (ev.variant === 'variant_A') {
        if (ev.eventType === 'impression') impA++;
        if (ev.eventType === 'click') clkA++;
      } else if (ev.variant === 'variant_B') {
        if (ev.eventType === 'impression') impB++;
        if (ev.eventType === 'click') clkB++;
      }

      if (ev.eventType === 'click') {
        bookCounts.set(ev.bookId, (bookCounts.get(ev.bookId) || 0) + 1);
      }
    }

    const ctrA = impA > 0 ? Math.round((clkA / impA) * 1000) / 1000 : 0;
    const ctrB = impB > 0 ? Math.round((clkB / impB) * 1000) / 1000 : 0;

    const topBooks = Array.from(bookCounts.entries())
      .map(([bookId, count]) => ({
        bookId,
        title: `Book ${bookId}`,
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      variantA: { impressions: impA, clicks: clkA, ctr: ctrA },
      variantB: { impressions: impB, clicks: clkB, ctr: ctrB },
      totalEvents: this.events.length,
      topRecommendedBooks: topBooks,
    };
  }

  public reset(): void {
    this.events = [];
  }
}
