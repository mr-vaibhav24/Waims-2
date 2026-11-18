import { runLoadTest } from './runner.ts';

const BASE_URL = process.env.TARGET_URL || 'http://localhost:3000';

async function main() {
  console.log(`Starting synthetic load test against ${BASE_URL}...`);

  const endpoints = [
    { name: 'Catalog', path: '/api/search?q=quantum&limit=10' },
    { name: 'Search', path: '/api/search?q=physics' },
    { name: 'PDP Counters', path: '/api/analytics/counters/sample-book-01' },
    { name: 'Tax Calculation', path: '/api/commerce/calculate-tax', method: 'POST', body: { amountPaise: 49900, buyerState: 'MH', sellerState: 'DL' } },
    { name: 'Coupon Validation', path: '/api/commerce/validate-coupon', method: 'POST', body: { code: 'WELCOME10', orderTotalPaise: 49900 } },
  ];

  const result = await runLoadTest({
    baseUrl: BASE_URL,
    totalRequests: 100,
    concurrency: 20,
    endpoints,
  });

  console.log('\n--- OVERALL RESULTS ---');
  console.log(`Total Requests: ${result.overall.total}`);
  console.log(`Success Rate: ${Math.round((1 - result.overall.errorRate) * 100)}%`);
  console.log(`Throughput: ${result.overall.rps} req/sec`);
  console.log(`p50 Latency: ${result.overall.p50Ms} ms`);
  console.log(`p95 Latency: ${result.overall.p95Ms} ms (Target: < 500ms)`);
  console.log(`p99 Latency: ${result.overall.p99Ms} ms`);
  console.log(`SLA Passed: ${result.slaPassed ? 'YES (PASS)' : 'NO (FAIL)'}`);

  console.log('\n--- PER ENDPOINT BREAKDOWN ---');
  for (const [name, stats] of Object.entries(result.perEndpoint)) {
    console.log(`${name.padEnd(20)} | p50: ${stats.p50Ms}ms | p95: ${stats.p95Ms}ms | rps: ${stats.rps}`);
  }
}

if (process.argv[1].endsWith('run-benchmark.mjs')) {
  main().catch(console.error);
}

