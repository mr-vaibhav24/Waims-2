import type { Legacy404Telemetry } from '@waims/types';

export class RedirectTelemetryLogger {
  private misses: Map<string, Legacy404Telemetry> = new Map();

  public logMiss(path: string, referrer?: string | null, userAgent?: string | null): Legacy404Telemetry {
    const normalized = path.toLowerCase();
    const existing = this.misses.get(normalized);
    const now = new Date().toISOString();

    if (existing) {
      existing.hits += 1;
      existing.timestamp = now;
      if (referrer) existing.referrer = referrer;
      this.misses.set(normalized, existing);
      return existing;
    }

    const entry: Legacy404Telemetry = {
      path: normalized,
      referrer: referrer || null,
      userAgent: userAgent || null,
      timestamp: now,
      hits: 1,
    };
    this.misses.set(normalized, entry);
    return entry;
  }

  public getMisses(): Legacy404Telemetry[] {
    return Array.from(this.misses.values()).sort((a, b) => b.hits - a.hits);
  }

  public clear(): void {
    this.misses.clear();
  }
}

