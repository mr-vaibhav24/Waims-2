import type { LatencyStats, WebVitalMetricName } from '@waims/types';

/**
 * Calculates accurate statistical quantiles and error rates from latency samples.
 */
export function calculateLatencyStats(
  samplesMs: number[],
  elapsedSeconds: number,
  failedCount = 0
): LatencyStats {
  if (samplesMs.length === 0) {
    return {
      total: 0,
      successful: 0,
      failed: 0,
      errorRate: 0,
      minMs: 0,
      maxMs: 0,
      meanMs: 0,
      p50Ms: 0,
      p90Ms: 0,
      p95Ms: 0,
      p99Ms: 0,
      rps: 0,
    };
  }

  const sorted = [...samplesMs].sort((a, b) => a - b);
  const total = sorted.length;
  const successful = Math.max(0, total - failedCount);
  const sum = sorted.reduce((acc, v) => acc + v, 0);

  const quantile = (q: number) => {
    const idx = Math.min(Math.floor(q * total), total - 1);
    return Math.round(sorted[idx] * 100) / 100;
  };

  return {
    total,
    successful,
    failed: failedCount,
    errorRate: total > 0 ? Math.round((failedCount / total) * 1000) / 1000 : 0,
    minMs: Math.round(sorted[0] * 100) / 100,
    maxMs: Math.round(sorted[total - 1] * 100) / 100,
    meanMs: Math.round((sum / total) * 100) / 100,
    p50Ms: quantile(0.5),
    p90Ms: quantile(0.9),
    p95Ms: quantile(0.95),
    p99Ms: quantile(0.99),
    rps: Math.round((total / Math.max(0.001, elapsedSeconds)) * 10) / 10,
  };
}

/**
 * Validates whether an execution meets the WAIMS 2.0 SLA budget:
 * - p95 < 500ms
 * - error rate < 1% (0.01)
 */
export function verifySlaBudget(
  stats: LatencyStats,
  customThresholds: { maxP95Ms?: number; maxErrorRate?: number } = {}
): { passed: boolean; violations: string[] } {
  const maxP95 = customThresholds.maxP95Ms ?? 500;
  const maxErrorRate = customThresholds.maxErrorRate ?? 0.01;
  const violations: string[] = [];

  if (stats.p95Ms > maxP95) {
    violations.push(`p95 latency of ${stats.p95Ms}ms exceeds SLA limit of ${maxP95}ms`);
  }

  if (stats.errorRate > maxErrorRate) {
    violations.push(
      `Error rate of ${Math.round(stats.errorRate * 100)}% exceeds SLA limit of ${Math.round(maxErrorRate * 100)}%`
    );
  }

  return {
    passed: violations.length === 0,
    violations,
  };
}

/**
 * Evaluates Core Web Vitals metric thresholds per Google Web Vitals specification:
 * - LCP: Good <= 2500ms, Needs Improvement <= 4000ms, Poor > 4000ms
 * - CLS: Good <= 0.1, Needs Improvement <= 0.25, Poor > 0.25
 * - INP: Good <= 200ms, Needs Improvement <= 500ms, Poor > 500ms
 * - FID: Good <= 100ms, Needs Improvement <= 300ms, Poor > 300ms
 * - TTFB: Good <= 800ms, Needs Improvement <= 1800ms, Poor > 1800ms
 */
export function evaluateWebVital(
  name: WebVitalMetricName,
  value: number
): 'good' | 'needs-improvement' | 'poor' {
  switch (name) {
    case 'LCP':
      if (value <= 2500) return 'good';
      if (value <= 4000) return 'needs-improvement';
      return 'poor';
    case 'CLS':
      if (value <= 0.1) return 'good';
      if (value <= 0.25) return 'needs-improvement';
      return 'poor';
    case 'INP':
      if (value <= 200) return 'good';
      if (value <= 500) return 'needs-improvement';
      return 'poor';
    case 'FID':
      if (value <= 100) return 'good';
      if (value <= 300) return 'needs-improvement';
      return 'poor';
    case 'TTFB':
      if (value <= 800) return 'good';
      if (value <= 1800) return 'needs-improvement';
      return 'poor';
    default:
      return 'good';
  }
}

