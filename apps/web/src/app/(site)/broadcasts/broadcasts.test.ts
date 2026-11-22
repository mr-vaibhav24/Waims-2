import { describe, it, expect } from 'vitest';
import { defaultScreenApisStore } from '@waims/db';
import { UploadBroadcastMediaRequestSchema } from '@waims/types';

describe('P5-T04: Broadcast Publishing (Portal + YouTube) & Audio Summary', () => {
  it('loads seeded broadcast episodes with privacy embeds and chapters', () => {
    defaultScreenApisStore.ensureSeeded();
    const episodes = defaultScreenApisStore.getBroadcastEpisodes();

    expect(episodes.length).toBeGreaterThanOrEqual(2);

    const first = episodes[0];
    expect(first.youtubeId).toBeDefined();
    expect(first.chapters.length).toBeGreaterThan(0);
    expect(first.transcript).toContain('[00:00]');
    expect(first.keyTakeaways.length).toBeGreaterThan(0);
    expect(first.authorName).toBeDefined();
  });

  it('validates UploadBroadcastMediaRequest schema correctly', () => {
    const validPayload = {
      title: 'Advanced Materials in Renewable Energy',
      description: 'Long discussion on photovoltaic perovskite stability under tropical moisture.',
      youtubeId: 'abc123456',
      durationMinutes: 45,
      authorId: 'author-adv-01',
      authorName: 'Dr. Vikram Sethi',
      authorDesignation: 'Professor of Material Science, IIT Bombay',
      keyTakeaways: ['Perovskite stability increased to 10,000 hours', 'Encapsulation with hydrophobic polymers'],
      tags: ['Renewable Energy', 'Solar', 'Materials'],
      chapters: [
        { title: 'Introduction', timestamp: '00:00', seconds: 0 },
        { title: 'Field Trials in Western Ghats', timestamp: '12:30', seconds: 750 },
      ],
      transcript: '[00:00] Host: Welcome Dr. Sethi to WAIMS Broadcasts.\n[12:30] Dr. Sethi: Moisture degradation is solved.',
    };

    const parsed = UploadBroadcastMediaRequestSchema.safeParse(validPayload);
    expect(parsed.success).toBe(true);

    // Invalid payload without required transcript
    const invalidPayload = { ...validPayload, transcript: '' };
    const invalidParsed = UploadBroadcastMediaRequestSchema.safeParse(invalidPayload);
    expect(invalidParsed.success).toBe(false);
  });

  it('retrieves episode by id or by slug', () => {
    defaultScreenApisStore.ensureSeeded();
    const episodes = defaultScreenApisStore.getBroadcastEpisodes();
    const target = episodes[0];

    const byId = defaultScreenApisStore.getBroadcastEpisodeById(target.id);
    expect(byId).toEqual(target);

    const bySlug = defaultScreenApisStore.getBroadcastEpisodeById(target.slug);
    expect(bySlug).toEqual(target);

    const notFound = defaultScreenApisStore.getBroadcastEpisodeById('non-existent-id');
    expect(notFound).toBeNull();
  });
});
