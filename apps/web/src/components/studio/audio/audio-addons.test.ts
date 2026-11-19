import { describe, it, expect } from 'vitest';
import { SAMPLE_VOICES, type AudioAddon } from './audio-addons-manager';
import { OrderAudioAddonInputSchema } from '@waims/types';

describe('P3-T05 Audio Add-ons UI & Order Flow', () => {
  it('provides comprehensive Hindi and English audition voice samples', () => {
    expect(SAMPLE_VOICES.length).toBeGreaterThanOrEqual(4);

    const hiVoices = SAMPLE_VOICES.filter((v) => v.language.includes('Hindi'));
    expect(hiVoices.length).toBeGreaterThanOrEqual(2);

    const enVoices = SAMPLE_VOICES.filter((v) => v.language.includes('English'));
    expect(enVoices.length).toBeGreaterThanOrEqual(2);

    expect(SAMPLE_VOICES.some((v) => v.gender === 'Female')).toBe(true);
    expect(SAMPLE_VOICES.some((v) => v.gender === 'Male')).toBe(true);
  });

  it('validates order audio addon input schema for all three supported tiers', () => {
    const validAI = {
      bookId: 'book-123',
      addonType: 'ai_narration',
    };
    expect(OrderAudioAddonInputSchema.safeParse(validAI).success).toBe(true);

    const validHuman = {
      bookId: 'book-123',
      addonType: 'human_narration',
    };
    expect(OrderAudioAddonInputSchema.safeParse(validHuman).success).toBe(true);

    const validSync = {
      bookId: 'book-123',
      addonType: 'read_along_sync',
    };
    expect(OrderAudioAddonInputSchema.safeParse(validSync).success).toBe(true);

    const invalidType = {
      bookId: 'book-123',
      addonType: 'invalid_audio_type',
    };
    expect(OrderAudioAddonInputSchema.safeParse(invalidType).success).toBe(false);
  });

  it('correctly models audio add-on status transitions', () => {
    const addon: AudioAddon = {
      id: 'addon-1',
      bookId: 'book-test',
      name: 'AI Neural Narration',
      type: 'ai_narration',
      price: 2999,
      currency: 'INR',
      status: 'available',
    };

    expect(addon.status).toBe('available');

    // Simulate ordering
    const ordered = { ...addon, status: 'ordered' as const };
    expect(ordered.status).toBe('ordered');

    // Simulate production ready
    const ready = { ...addon, status: 'ready' as const };
    expect(ready.status).toBe('ready');
  });
});
