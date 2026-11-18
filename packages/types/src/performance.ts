import { z } from 'zod';

export const LatencyStatsSchema = z.object({
  total: z.number().int().nonnegative(),
  successful: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  errorRate: z.number().min(0).max(1),
  minMs: z.number().nonnegative(),
  maxMs: z.number().nonnegative(),
  meanMs: z.number().nonnegative(),
  p50Ms: z.number().nonnegative(),
  p90Ms: z.number().nonnegative(),
  p95Ms: z.number().nonnegative(),
  p99Ms: z.number().nonnegative(),
  rps: z.number().nonnegative(),
});
export type LatencyStats = z.infer<typeof LatencyStatsSchema>;

export const WebVitalMetricNameSchema = z.enum([
  'LCP', // Largest Contentful Paint (< 2.5s)
  'CLS', // Cumulative Layout Shift (< 0.1)
  'INP', // Interaction to Next Paint (< 200ms)
  'FID', // First Input Delay (< 100ms)
  'TTFB', // Time to First Byte (< 800ms)
]);
export type WebVitalMetricName = z.infer<typeof WebVitalMetricNameSchema>;

export const CoreWebVitalsMetricSchema = z.object({
  id: z.string(),
  name: WebVitalMetricNameSchema,
  value: z.number(),
  rating: z.enum(['good', 'needs-improvement', 'poor']),
  delta: z.number().optional(),
  path: z.string(),
  navigationType: z.string().optional(),
  timestamp: z.string(),
});
export type CoreWebVitalsMetric = z.infer<typeof CoreWebVitalsMetricSchema>;

export const ConnectionPoolConfigSchema = z.object({
  maxConnections: z.number().int().positive(),
  idleTimeoutSeconds: z.number().int().positive(),
  connectTimeoutSeconds: z.number().int().positive(),
  maxLifetimeSeconds: z.number().int().positive(),
  environment: z.enum(['development', 'staging', 'production']),
  vpsTier: z.enum(['kvm2_4gb', 'kvm4_8gb', 'kvm8_16gb']),
});
export type ConnectionPoolConfig = z.infer<typeof ConnectionPoolConfigSchema>;

export const PerformanceBenchmarkReportSchema = z.object({
  timestamp: z.string(),
  environment: z.string(),
  overall: LatencyStatsSchema,
  endpoints: z.record(LatencyStatsSchema),
  slaPassed: z.boolean(),
  thresholds: z.object({
    maxP95Ms: z.number(),
    maxErrorRate: z.number(),
  }),
});
export type PerformanceBenchmarkReport = z.infer<typeof PerformanceBenchmarkReportSchema>;

