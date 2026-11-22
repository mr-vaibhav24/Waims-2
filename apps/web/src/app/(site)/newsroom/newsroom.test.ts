import { describe, it, expect, beforeEach } from 'vitest';
import { defaultScreenApisStore } from '@waims/db';
import { newsArticle, SITE_URL } from '../../../components/site/json-ld';

describe('P5-T09 Press Release Add-on & Public Newsroom', () => {
  beforeEach(() => {
    defaultScreenApisStore.ensureSeeded();
  });

  it('retrieves default distributed press releases when store is initialized', () => {
    const releases = defaultScreenApisStore.getPressReleases();
    expect(releases.length).toBeGreaterThanOrEqual(3);

    const first = releases[0];
    expect(first.headline).toBeDefined();
    expect(first.body).toBeDefined();
    expect(first.targetOutlets.length).toBeGreaterThanOrEqual(2);
    expect(first.status).toBe('distributed');
  });

  it('allows creating an ordered press release that requires editor review', () => {
    const created = defaultScreenApisStore.createPressRelease({
      bookId: 'book-ai-advances-2026',
      headline: 'New Research Monograph on Transformer Architectures for Indic NLP',
      body: 'Comprehensive benchmark showing 15% improvement across Hindi and Tamil grammatical parsing.',
      targetOutlets: ['Press Trust of India', 'EdexLive'],
      status: 'ordered',
    });

    expect(created.id).toMatch(/^pr-/);
    expect(created.status).toBe('ordered');

    const fetched = defaultScreenApisStore.getPressReleaseById(created.id);
    expect(fetched).not.toBeNull();
    expect(fetched?.headline).toContain('Transformer Architectures');
  });

  it('allows editor to approve and transition status from ordered to distributed', () => {
    const created = defaultScreenApisStore.createPressRelease({
      bookId: 'book-env-001',
      headline: 'Water Treatment Nano-filters Patent Published',
      body: 'Detailed technical report released under open documentation.',
      targetOutlets: ['ANI Education'],
      status: 'ordered',
    });

    const approved = defaultScreenApisStore.updatePressReleaseStatus(created.id, 'distributed');
    expect(approved?.status).toBe('distributed');

    const updated = defaultScreenApisStore.getPressReleaseById(created.id);
    expect(updated?.status).toBe('distributed');
  });

  it('generates schema.org compliant NewsArticle JSON-LD structure', () => {
    const sample = {
      headline: 'WAIMS Academic Press Announces 2026 National Monograph Awards',
      body: 'Official recipient announcement across Indian universities.',
      datePublished: '2026-11-20T10:00:00Z',
      url: `${SITE_URL}/newsroom/pr-001`,
      outlets: ['PTI', 'ANI'],
    };

    const ld = newsArticle(sample);

    expect(ld['@context']).toBe('https://schema.org');
    expect(ld['@type']).toBe('NewsArticle');
    expect(ld.headline).toBe(sample.headline);
    expect(ld.articleBody).toBe(sample.body);
    expect(ld.author.name).toBe('WAIMS Academic Press');
    expect(ld.publisher.name).toBe('WAIMS Publishing');
  });
});
