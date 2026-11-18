/**
 * Shared SLA thresholds for WAIMS 2.0 k6 performance tests.
 * Requirements:
 * - p95 API response time < 500ms at expected peak load
 * - p99 API response time < 1000ms
 * - Failed request rate < 1%
 */
export const defaultThresholds = {
  http_req_duration: ['p(95)<500', 'p(99)<1000'],
  http_req_failed: ['rate<0.01'],
};

export const stressThresholds = {
  http_req_duration: ['p(95)<750'], // Grace margin under 2x spike
  http_req_failed: ['rate<0.05'],
};

