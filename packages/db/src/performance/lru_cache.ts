export interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  itemCount: number;
  maxItems: number;
  hitRatio: number;
}

/**
 * High-performance In-Memory LRU Cache with TTL support for read-heavy operations.
 * Used for PDP metadata, catalog search facets, and redirect lookup acceleration.
 */
export class FastLruCache<T = any> {
  private cache = new Map<string, CacheEntry<T>>();
  private maxItems: number;
  private defaultTtlMs: number;
  private hits = 0;
  private misses = 0;

  constructor(options: { maxItems?: number; defaultTtlMs?: number } = {}) {
    this.maxItems = options.maxItems || 1000;
    this.defaultTtlMs = options.defaultTtlMs || 60_000; // 60s default
  }

  get(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) {
      this.misses++;
      return null;
    }

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      this.misses++;
      return null;
    }

    // Refresh LRU order: delete and re-insert
    this.cache.delete(key);
    this.cache.set(key, entry);
    this.hits++;
    return entry.value;
  }

  set(key: string, value: T, ttlMs?: number): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxItems) {
      // Evict oldest (first key in map)
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }

    const expiresAt = Date.now() + (ttlMs !== undefined ? ttlMs : this.defaultTtlMs);
    this.cache.set(key, { value, expiresAt });
  }

  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return false;
    }
    return true;
  }

  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
  }

  getStats(): CacheStats {
    const total = this.hits + this.misses;
    return {
      hits: this.hits,
      misses: this.misses,
      itemCount: this.cache.size,
      maxItems: this.maxItems,
      hitRatio: total > 0 ? Math.round((this.hits / total) * 1000) / 1000 : 0,
    };
  }

  /**
   * Helper that executes the getter on miss, caches the result, and returns it.
   */
  async getOrSet(key: string, fetcher: () => Promise<T>, ttlMs?: number): Promise<T> {
    const cached = this.get(key);
    if (cached !== null) return cached;

    const fresh = await fetcher();
    this.set(key, fresh, ttlMs);
    return fresh;
  }
}

