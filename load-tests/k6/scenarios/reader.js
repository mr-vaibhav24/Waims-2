import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.TARGET_URL || 'http://localhost:3000';

export function runReaderScenario() {
  const bookId = 'book_sample_01';
  const page = Math.floor(Math.random() * 5) + 1;

  const paginationUrl = `${BASE_URL}/api/books/${bookId}/pagination?page=${page}&trimSize=6x9`;
  const res = http.get(paginationUrl, {
    tags: { name: 'ReaderPagination' },
    headers: { 'Accept': 'application/json' },
  });

  check(res, {
    'reader status 200 or 404': (r) => r.status === 200 || r.status === 404,
    'reader latency under 500ms': (r) => r.timings.duration < 500,
  });

  sleep(1.0 + Math.random() * 0.5);
}

