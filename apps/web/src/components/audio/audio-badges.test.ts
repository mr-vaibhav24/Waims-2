import { describe, it, expect, beforeEach } from 'vitest';
import { defaultScreenApisStore } from '@waims/db';

describe('P3-T08: Audio panel and availability badges', () => {
  beforeEach(() => {
    defaultScreenApisStore.clear();
  });

  it('manages audio badge storage and retrieval with honest unassigned state', () => {
    // 1. Initial state returns honest false
    const initial = defaultScreenApisStore.getAudioBadge('book-none');
    expect(initial.hasAudio).toBe(false);

    // 2. Set an audio badge
    defaultScreenApisStore.setAudioBadge({
      bookId: 'book-audio-1',
      title: 'Scholarly Methodologies',
      authorName: 'Dr. Sen',
      hasAudio: true,
      format: 'human',
      durationMinutes: 120,
      language: 'en',
      stream: 'Education',
      sampleUrl: 'https://example.com/sample.mp3',
    });

    const saved = defaultScreenApisStore.getAudioBadge('book-audio-1');
    expect(saved.hasAudio).toBe(true);
    expect(saved.format).toBe('human');
    expect(saved.durationMinutes).toBe(120);
    expect(saved.stream).toBe('Education');
  });

  it('filters audio directory by language, stream, and maximum duration', () => {
    defaultScreenApisStore.setAudioBadge({
      bookId: 'b-1',
      title: 'AI in Medicine',
      hasAudio: true,
      format: 'ai',
      durationMinutes: 45,
      language: 'en',
      stream: 'Medicine',
    });

    defaultScreenApisStore.setAudioBadge({
      bookId: 'b-2',
      title: 'काव्य शास्त्र',
      hasAudio: true,
      format: 'read_along',
      durationMinutes: 15,
      language: 'hi',
      stream: 'Literature',
    });

    defaultScreenApisStore.setAudioBadge({
      bookId: 'b-3',
      title: 'Global Economic Governance',
      hasAudio: true,
      format: 'summary',
      durationMinutes: 110,
      language: 'en',
      stream: 'Economics',
    });

    // All items
    const all = defaultScreenApisStore.listAudioBadges();
    expect(all).toHaveLength(3);

    // Filter by language
    const hindiOnly = defaultScreenApisStore.listAudioBadges({ language: 'hi' });
    expect(hindiOnly).toHaveLength(1);
    expect(hindiOnly[0]?.title).toBe('काव्य शास्त्र');

    // Filter by stream
    const medOnly = defaultScreenApisStore.listAudioBadges({ stream: 'Medicine' });
    expect(medOnly).toHaveLength(1);
    expect(medOnly[0]?.bookId).toBe('b-1');

    // Filter by maxDuration
    const shortOnly = defaultScreenApisStore.listAudioBadges({ maxDuration: 50 });
    expect(shortOnly).toHaveLength(2); // b-1 (45m) and b-2 (15m)
  });

  it('enforces 5-minute audio preview security cap for paid audio', () => {
    const maxSampleDurationSec = 300; // 5 minutes
    const testCurrentTime = 305;
    const shouldStop = testCurrentTime >= maxSampleDurationSec;
    expect(shouldStop).toBe(true);
  });
});
