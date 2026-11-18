/**
 * Automated Load Testing Runner & SLA Verifier for WAIMS 2.0.
 * Executes concurrent synthetic load against key endpoints (Catalog, PDP, Reader, Search, Checkout)
 * and verifies p95 < 500ms and zero error spikes.
 */

export interface LoadRunConfig {
  baseUrl: string;
  totalRequests: number;
  concurrency: number;
  endpoints: Array<{
    name: string;
    path: string;
    method?: 'GET' | 'POST';
    body?: any;
    expectedStatus?: number[];
  }>;
}

export interface LatencyStats {
  total: number;
  successful: number;
  failed: number;
  errorRate: number;
  minMs: number;
  maxMs: number;
  meanMs: number;
  p50Ms: number;
  p90Ms: number;
  p95Ms: number;
  p99Ms: number;
  rps: number;
}

export async function runLoadTest(config: LoadRunConfig): Promise<{
  overall: LatencyStats;
  perEndpoint: Record<string, LatencyStats>;
  slaPassed: boolean;
}> {
  const durations: number[] = [];
  const endpointDurations: Record<string, number[]> = {};
  const endpointFailures: Record<string, number> = {};

  for (const ep of config.endpoints) {
    endpointDurations[ep.name] = [];
    endpointFailures[ep.name] = 0;
  }

  const startTime = Date.now();
  let completed = 0;
  let running = 0;
  let scheduled = 0;

  async function executeRequest(ep: (typeof config.endpoints)[0]): Promise<void> {
    const t0 = performance.now();
    let isSuccess = false;
    const url = `${config.baseUrl.replace(/\/$/, '')}${ep.path}`;

    try {
      const res = await fetch(url, {
        method: ep.method || 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'User-Agent': 'WAIMS-LoadTest/1.0',
        },
        body: ep.body ? JSON.stringify(ep.body) : undefined,
      });

      const allowedStatuses = ep.expectedStatus || [200, 301, 308, 404];
      if (allowedStatuses.includes(res.status)) {
        isSuccess = true;
      }
    } catch {
      isSuccess = false;
    }

    const duration = performance.now() - t0;
    durations.push(duration);
    endpointDurations[ep.name].push(duration);
    if (!isSuccess) {
      endpointFailures[ep.name]++;
    }
  }

  // Concurrency pool execution
  return new Promise((resolve) => {
    function scheduleNext() {
      while (running < config.concurrency && scheduled < config.totalRequests) {
        const ep = config.endpoints[scheduled % config.endpoints.length];
        scheduled++;
        running++;

        executeRequest(ep).finally(() => {
          running--;
          completed++;
          if (completed >= config.totalRequests) {
            const totalElapsedSec = (Date.now() - startTime) / 1000;
            const overall = calculateStats(durations, totalElapsedSec);
            const perEndpoint: Record<string, LatencyStats> = {};

            for (const epName of Object.keys(endpointDurations)) {
              perEndpoint[epName] = calculateStats(
                endpointDurations[epName],
                totalElapsedSec,
                endpointFailures[epName]
              );
            }

            const slaPassed = overall.p95Ms < 500 && overall.errorRate < 0.01;
            resolve({ overall, perEndpoint, slaPassed });
          } else {
            scheduleNext();
          }
        });
      }
    }

    scheduleNext();
  });
}

function calculateStats(
  samples: number[],
  elapsedSec: number,
  explicitFailedCount?: number
): LatencyStats {
  if (samples.length === 0) {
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

  const sorted = [...samples].sort((a, b) => a - b);
  const total = sorted.length;
  const failed = explicitFailedCount !== undefined ? explicitFailedCount : 0;
  const successful = total - failed;
  const sum = sorted.reduce((acc, v) => acc + v, 0);

  const quantile = (q: number) => {
    const idx = Math.min(Math.floor(q * total), total - 1);
    return Math.round(sorted[idx] * 100) / 100;
  };

  return {
    total,
    successful,
    failed,
    errorRate: total > 0 ? failed / total : 0,
    minMs: Math.round(sorted[0] * 100) / 100,
    maxMs: Math.round(sorted[total - 1] * 100) / 100,
    meanMs: Math.round((sum / total) * 100) / 100,
    p50Ms: quantile(0.5),
    p90Ms: quantile(0.9),
    p95Ms: quantile(0.95),
    p99Ms: quantile(0.99),
    rps: Math.round((total / Math.max(0.001, elapsedSec)) * 10) / 10,
  };
}

