import { describe, it, expect, vi } from 'vitest';
import sitemap from './sitemap';
import robots from './robots';

describe('P1-T14: SEO & AEO Foundation', () => {
  it('generates a valid sitemap with all core public routes', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ items: [{ slug: 'quantum-physics', isSample: false, publishedAt: '2026-01-01' }] }),
    } as Response);
    const entries = await sitemap();
    fetchSpy.mockRestore();
    expect(entries.length).toBeGreaterThan(10);
    const urls = entries.map((e) => e.url);

    expect(urls.some((u) => u.endsWith('/'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/books'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/about'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/pricing'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/qrate'))).toBe(true);
    expect(urls.some((u) => u.includes('/policies/'))).toBe(true);
    expect(urls.some((u) => u.includes('/services/'))).toBe(true);
  });

  it('generates valid robots.txt rules protecting private studio and admin panels', () => {
    const r = robots();
    expect(r.sitemap).toContain('sitemap.xml');
    const rules = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rules).toBeDefined();
    expect(rules?.allow).toBe('/');
    expect(rules?.disallow).toContain('/admin');
    expect(rules?.disallow).toContain('/studio');
    expect(rules?.disallow).toContain('/api/');
  });
});
