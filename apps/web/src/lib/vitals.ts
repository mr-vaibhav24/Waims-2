import type { WebVitalMetricName } from '@waims/types';

export interface VitalPayload {
  id: string;
  name: WebVitalMetricName;
  value: number;
  delta?: number;
  path: string;
  navigationType?: string;
}

/**
 * Sends Core Web Vitals telemetry to the server via Beacon API or keepalive fetch.
 */
export function sendWebVitalMetric(metric: VitalPayload) {
  const url = '/api/analytics/vitals';
  const body = JSON.stringify({
    ...metric,
    timestamp: new Date().toISOString(),
  });

  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    const blob = new Blob([body], { type: 'application/json' });
    navigator.sendBeacon(url, blob);
  } else if (typeof fetch === 'function') {
    fetch(url, {
      method: 'POST',
      body,
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
    }).catch(() => {
      // Non-blocking fire-and-forget telemetry
    });
  }
}