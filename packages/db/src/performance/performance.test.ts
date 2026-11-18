import { describe, it, expect, beforeEach } from 'vitest';
import {
  FastLruCache,
  getRecommendedPoolConfig,
  evaluatePoolHealth,
  calculateLatencyStats,
  verifySlaBudget,
  evaluateWebVital,
  generateSqlIndexScript,
  RECOMMENDED_QUERY_INDEXES,
} from './index';

describe('P8-T02 Performance & Load Testing Suite', () => {
  describe('FastLruCache', () => {
    let cache: FastLruCache<string>;

    beforeEach(() => {
      cache = new FastLruCache<string>({ maxItems: 3, defaultTtlMs: 50 });
    });

    it('sets and gets cached items correctly', () => {
      cache.set('key1', 'value1');
      expect(cache.get('key1')).toBe('value1');
      expect(cache.has('key1')).toBe(true);

      const stats = cache.getStats();
      expect(stats.hits).toBe(1);
      expect(stats.misses).toBe(0);
      expect(stats.hitRatio).toBe(1);
    });

    it('returns null on cache miss', () => {
      expect(cache.get('nonexistent')).toBeNull();
      const stats = cache.getStats();
      expect(stats.misses).toBe(1);
    });

    it('evicts least recently used items when exceeding maxItems', () => {
      cache.set('a', '1');
      cache.set('b', '2');
      cache.set('c', '3');

      // Access 'a' to make it most recently used (order is now b, c, a)
      expect(cache.get('a')).toBe('1');

      // Add 'd', which should evict 'b'
      cache.set('d', '4');

      expect(cache.get('b')).toBeNull();
      expect(cache.get('a')).toBe('1');
      expect(cache.get('c')).toBe('3');
      expect(cache.get('d')).toBe('4');
    });

    it('expires items after TTL', async () => {
      cache.set('temp', 'val', 10); // 10ms TTL
      expect(cache.get('temp')).toBe('val');

      await new Promise((res) => setTimeout(res, 20));
      expect(cache.get('temp')).toBeNull();
    });

    it('getOrSet returns cached value or executes fetcher on miss', async () => {
      let callCount = 0;
      const fetcher = async () => {
        callCount++;
        return 'fresh-data';
      };

      const res1 = await cache.getOrSet('test-key', fetcher);
      expect(res1).toBe('fresh-data');
      expect(callCount).toBe(1);

      const res2 = await cache.getOrSet('test-key', fetcher);
      expect(res2).toBe('fresh-data');
      expect(callCount).toBe(1); // Cached, no second call
    });
  });

  describe('Postgres Connection Pool Sizing & Health', () => {
    it('scales connection pool limits according to VPS RAM tier', () => {
      const kvm2 = getRecommendedPoolConfig('kvm2_4gb', 'production');
      expect(kvm2.maxConnections).toBe(10);

      const kvm4 = getRecommendedPoolConfig('kvm4_8gb', 'production');
      expect(kvm4.maxConnections).toBe(20);

      const kvm8 = getRecommendedPoolConfig('kvm8_16gb', 'production');
      expect(kvm8.maxConnections).toBe(40);
    });

    it('restricts connections in development environment', () => {
      const dev = getRecommendedPoolConfig('kvm4_8gb', 'development');
      expect(dev.maxConnections).toBe(5);
    });

    it('evaluates pool health and triggers warnings at high saturation', () => {
      const normal = evaluatePoolHealth(8, 20); // 40%
      expect(normal.healthy).toBe(true);
      expect(normal.warning).toBeUndefined();

      const elevated = evaluatePoolHealth(16, 20); // 80%
      expect(elevated.healthy).toBe(true);
      expect(elevated.warning).toContain('WARNING');

      const critical = evaluatePoolHealth(19, 20); // 95%
      expect(critical.healthy).toBe(false);
      expect(critical.warning).toContain('CRITICAL');
    });
  });

  describe('Latency Quantiles & SLA Verification', () => {
    it('calculates accurate percentiles for latency samples', () => {
      // 100 samples from 1ms to 100ms
      const samples = Array.from({ length: 100 }, (_, i) => i + 1);
      const stats = calculateLatencyStats(samples, 1, 0);

      expect(stats.total).toBe(100);
      expect(stats.minMs).toBe(1);
      expect(stats.maxMs).toBe(100);
      expect(stats.p50Ms).toBe(51);
      expect(stats.p90Ms).toBe(91);
      expect(stats.p95Ms).toBe(96);
      expect(stats.p99Ms).toBe(100);
      expect(stats.errorRate).toBe(0);
    });

    it('verifies SLA budget when p95 < 500ms and errors < 1%', () => {
      const goodStats = calculateLatencyStats([50, 100, 150, 200, 350], 1, 0);
      const check = verifySlaBudget(goodStats);
      expect(check.passed).toBe(true);
      expect(check.violations.length).toBe(0);
    });

    it('flags SLA violations when p95 exceeds 500ms or error rate exceeds threshold', () => {
      const slowSamples = [100, 200, 300, 600, 750];
      const slowStats = calculateLatencyStats(slowSamples, 1, 1);
      const check = verifySlaBudget(slowStats, { maxP95Ms: 500, maxErrorRate: 0.05 });

      expect(check.passed).toBe(false);
      expect(check.violations.some((v) => v.includes('p95 latency'))).toBe(true);
      expect(check.violations.some((v) => v.includes('Error rate'))).toBe(true);
    });
  });

  describe('Core Web Vitals Thresholds', () => {
    it('rates LCP correctly against Google 2.5s / 4.0s benchmarks', () => {
      expect(evaluateWebVital('LCP', 1800)).toBe('good');
      expect(evaluateWebVital('LCP', 2500)).toBe('good');
      expect(evaluateWebVital('LCP', 3200)).toBe('needs-improvement');
      expect(evaluateWebVital('LCP', 4500)).toBe('poor');
    });

    it('rates CLS correctly against 0.1 / 0.25 benchmarks', () => {
      expect(evaluateWebVital('CLS', 0.05)).toBe('good');
      expect(evaluateWebVital('CLS', 0.1)).toBe('good');
      expect(evaluateWebVital('CLS', 0.15)).toBe('needs-improvement');
      expect(evaluateWebVital('CLS', 0.35)).toBe('poor');
    });

    it('rates INP, FID, and TTFB correctly', () => {
      expect(evaluateWebVital('INP', 150)).toBe('good');
      expect(evaluateWebVital('INP', 300)).toBe('needs-improvement');
      expect(evaluateWebVital('INP', 600)).toBe('poor');

      expect(evaluateWebVital('TTFB', 400)).toBe('good');
      expect(evaluateWebVital('TTFB', 1200)).toBe('needs-improvement');
      expect(evaluateWebVital('TTFB', 2200)).toBe('poor');
    });
  });

  describe('Database Indexing Migration Script', () => {
    it('contains all recommended high-traffic query indexes', () => {
      const ddl = generateSqlIndexScript();
      expect(ddl).toContain('CREATE EXTENSION IF NOT EXISTS pg_trgm;');

      for (const rec of RECOMMENDED_QUERY_INDEXES) {
        expect(ddl).toContain(rec.indexName);
        expect(ddl).toContain(rec.table);
      }
    });
  });
});

