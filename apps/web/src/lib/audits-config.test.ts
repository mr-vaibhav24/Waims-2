import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('Queue v6 #9: Automated Audits CI configuration', () => {
  const repoRoot = resolve(__dirname, '../../../..');

  it('enforces Lighthouse CI target thresholds (Perf >= 90, A11y/SEO/BP >= 95)', () => {
    const raw = readFileSync(resolve(repoRoot, 'lighthouserc.json'), 'utf8');
    const cfg = JSON.parse(raw) as {
      ci: {
        collect: { url: string[]; startServerCommand: string };
        assert: { assertions: Record<string, [string, { minScore: number }]> };
      };
    };

    expect(cfg.ci.collect.startServerCommand).toContain('start');
    expect(cfg.ci.collect.url.length).toBeGreaterThanOrEqual(8);
    expect(cfg.ci.assert.assertions['categories:performance'][1].minScore).toBeGreaterThanOrEqual(0.9);
    expect(cfg.ci.assert.assertions['categories:accessibility'][1].minScore).toBeGreaterThanOrEqual(0.95);
    expect(cfg.ci.assert.assertions['categories:seo'][1].minScore).toBeGreaterThanOrEqual(0.95);
    expect(cfg.ci.assert.assertions['categories:best-practices'][1].minScore).toBeGreaterThanOrEqual(0.95);
  });

  it('includes @axe-core/playwright WCAG 2.2 AA audit across all Lane B public, studio, and admin routes', () => {
    const spec = readFileSync(resolve(repoRoot, 'apps/web/e2e/audits-lane-b.spec.ts'), 'utf8');
    expect(spec).toContain("@axe-core/playwright");
    expect(spec).toContain('wcag22aa');
    for (const requiredRoute of [
      "'/'",
      "'/books'",
      "'/qrate'",
      "'/about'",
      "'/events'",
      "'/contact'",
      "'/services/raw-to-fine'",
      "'/policies/privacy'",
      "'/studio'",
      "'/admin/inbox'",
    ]) {
      expect(spec).toContain(requiredRoute);
    }
  });
});
