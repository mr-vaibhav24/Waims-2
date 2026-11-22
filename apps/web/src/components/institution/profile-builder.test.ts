import { describe, it, expect, beforeEach } from 'vitest';
import { defaultScreenApisStore } from '@waims/db';
import { ProfileBuilderDataSchema } from '@waims/types';

describe('P4-T06 SDUI Profile Page Builder', () => {
  const institutionId = 'inst-tech-university-001';

  beforeEach(() => {
    defaultScreenApisStore.clear();
  });

  it('validates schema compliance for Puck block composition', () => {
    const validData = {
      institutionId,
      version: 1,
      puckBlocks: {
        items: [
          {
            id: 'block-hero-1',
            type: 'hero',
            title: 'Excellence in Academic Research',
            subtitle: 'Peer-reviewed scholarship and innovation.',
          },
          {
            id: 'block-stats-1',
            type: 'stats',
            title: 'Institutional Research Highlights',
            settings: { publicationsCount: '150+' },
          },
        ],
      },
      published: false,
      updatedAt: new Date().toISOString(),
    };

    const parsed = ProfileBuilderDataSchema.safeParse(validData);
    expect(parsed.success).toBe(true);
  });

  it('saves and retrieves draft profile configuration in store', () => {
    const initial = defaultScreenApisStore.getProfileBuilderData(institutionId);
    expect(initial).toBeNull();

    const data = {
      institutionId,
      version: 1,
      puckBlocks: {
        items: [
          { id: 'b1', type: 'hero', title: 'Main Banner' },
          { id: 'b2', type: 'about', title: 'About Campus' },
        ],
      },
      published: false,
      updatedAt: new Date().toISOString(),
    };

    defaultScreenApisStore.saveProfileBuilderData(data);
    const retrieved = defaultScreenApisStore.getProfileBuilderData(institutionId);

    expect(retrieved).not.toBeNull();
    expect(retrieved?.version).toBe(1);
    expect(retrieved?.published).toBe(false);
    expect((retrieved?.puckBlocks as { items: unknown[] }).items.length).toBe(2);
  });

  it('handles publishing state transition and version increments', () => {
    const draft = {
      institutionId,
      version: 1,
      puckBlocks: { items: [{ id: 'b1', type: 'hero', title: 'Draft Banner' }] },
      published: false,
      updatedAt: new Date().toISOString(),
    };
    defaultScreenApisStore.saveProfileBuilderData(draft);

    const published = {
      ...draft,
      version: 2,
      published: true,
      updatedAt: new Date().toISOString(),
    };
    defaultScreenApisStore.saveProfileBuilderData(published);

    const active = defaultScreenApisStore.getProfileBuilderData(institutionId);
    expect(active?.version).toBe(2);
    expect(active?.published).toBe(true);
  });
});
