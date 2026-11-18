import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.TARGET_URL || 'http://localhost:3000';

export function runPdpScenario() {
  const sampleBookIds = [
    'book_sample_01',
    'book_sample_02',
    'book_sample_03',
    'seed-book-1',
  ];
  const bookId = sampleBookIds[Math.floor(Math.random() * sampleBookIds.length)];

  // Fetch book metadata and counters
  const metaUrl = `${BASE_URL}/api/analytics/counters/${bookId}`;
  const res = http.get(metaUrl, {
    tags: { name: 'BookPDP_Counters' },
    headers: { 'Accept': 'application/json' },
  });

  check(res, {
    'pdp status 200 or 404': (r) => r.status === 200 || r.status === 404,
    'pdp latency under 400ms': (r) => r.timings.duration < 400,
  });

  sleep(0.4 + Math.random() * 0.4);
}

