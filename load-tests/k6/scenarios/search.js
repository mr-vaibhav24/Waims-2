import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.TARGET_URL || 'http://localhost:3000';

export function runSearchScenario() {
  const queries = [
    'physics',
    'कम्प्यूटर विज्ञान',
    'modern history',
    'mathematics',
    'कृत्रिम बुद्धिमत्ता',
    'thermodynamics',
  ];
  const q = queries[Math.floor(Math.random() * queries.length)];

  // 1. Text search
  const searchUrl = `${BASE_URL}/api/search?q=${encodeURIComponent(q)}`;
  const searchRes = http.get(searchUrl, {
    tags: { name: 'KeywordSearch' },
    headers: { 'Accept': 'application/json' },
  });

  check(searchRes, {
    'keyword search status 200': (r) => r.status === 200,
    'keyword search p95 under 300ms': (r) => r.timings.duration < 300,
  });

  // 2. Sample 10% traffic to RAG endpoint
  if (Math.random() < 0.1) {
    const ragPayload = JSON.stringify({ query: q, topK: 5 });
    const ragRes = http.post(`${BASE_URL}/api/search/rag`, ragPayload, {
      tags: { name: 'RAGSearch' },
      headers: { 'Content-Type': 'application/json' },
    });

    check(ragRes, {
      'rag status 200 or 503': (r) => r.status === 200 || r.status === 503,
      'rag response under 800ms': (r) => r.timings.duration < 800,
    });
  }

  sleep(0.6 + Math.random() * 0.4);
}

