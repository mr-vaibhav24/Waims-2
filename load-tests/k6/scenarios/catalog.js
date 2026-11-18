import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.TARGET_URL || 'http://localhost:3000';

export function runCatalogScenario() {
  const queryTerms = ['quantum', 'machine learning', 'hindi literature', 'history', 'physics', ''];
  const q = queryTerms[Math.floor(Math.random() * queryTerms.length)];
  const page = Math.floor(Math.random() * 3) + 1;

  const url = `${BASE_URL}/api/search?q=${encodeURIComponent(q)}&page=${page}&limit=12`;
  const res = http.get(url, {
    tags: { name: 'CatalogSearch' },
    headers: { 'Accept': 'application/json' },
  });

  check(res, {
    'catalog status 200': (r) => r.status === 200,
    'catalog response within 500ms': (r) => r.timings.duration < 500,
  });

  sleep(0.5 + Math.random() * 0.5);
}

