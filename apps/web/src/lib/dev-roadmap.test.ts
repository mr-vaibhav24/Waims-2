import { describe, it, expect } from 'vitest';
import { repoRoot, devRoadmapGuard, NO_STORE, serveFile } from './dev-roadmap';

describe('P0-T12: Dev Roadmap Security & Serving', () => {
  it('discovers repository root containing roadmap directory', () => {
    const root = repoRoot();
    expect(root).not.toBeNull();
    expect(typeof root).toBe('string');
    expect(typeof devRoadmapGuard).toBe('function');
  });

  it('provides security headers with no-store', () => {
    expect(NO_STORE['Cache-Control']).toBe('no-store');
    expect(NO_STORE['X-Content-Type-Options']).toBe('nosniff');
  });

  it('serves files strictly within base directory and matching allow regex', async () => {
    const root = repoRoot();
    if (!root) throw new Error('Root not found');
    const res = await serveFile(root, 'roadmap/roadmap.html', /^roadmap\/roadmap\.html$/);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/html');

    // Attempt traversal - must return 404
    const traversalRes = await serveFile(root, '../package.json', /package\.json/);
    expect(traversalRes.status).toBe(404);
  });
});
