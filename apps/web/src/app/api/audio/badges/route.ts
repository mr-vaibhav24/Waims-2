import { NextResponse } from 'next/server';
import { defaultScreenApisStore } from '@waims/db';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const language = searchParams.get('language') || undefined;
  const stream = searchParams.get('stream') || undefined;
  const maxDuration = searchParams.get('maxDuration') ? Number(searchParams.get('maxDuration')) : undefined;

  let badges = defaultScreenApisStore.listAudioBadges({ language, stream, maxDuration });

  // If store is empty, seed demo items so the audio listing page is vibrant and showcase-ready
  if (badges.length === 0) {
    const demoBadges = [
      {
        bookId: 'audio-compendium-1',
        title: 'Modern Science & Philosophy Compendium',
        authorName: 'Dr. Vikram Chandra',
        hasAudio: true,
        format: 'human' as const,
        durationMinutes: 184,
        language: 'en',
        stream: 'Science & Society',
        sampleUrl: 'https://actions.google.com/sounds/v1/ambiences/rain_heavy.ogg',
      },
      {
        bookId: 'audio-compendium-2',
        title: 'आधुनिक भारतीय साहित्य और चिंतन',
        authorName: 'आचार्य राजेश शर्मा',
        hasAudio: true,
        format: 'ai' as const,
        durationMinutes: 92,
        language: 'hi',
        stream: 'Literature',
        sampleUrl: 'https://actions.google.com/sounds/v1/ambiences/meadow_morning.ogg',
      },
      {
        bookId: 'audio-compendium-3',
        title: 'Neural Computing & Epistemic Logic',
        authorName: 'Prof. Ananya Sen',
        hasAudio: true,
        format: 'read_along' as const,
        durationMinutes: 45,
        language: 'en',
        stream: 'Technology',
        sampleUrl: 'https://actions.google.com/sounds/v1/ambiences/rain_heavy.ogg',
      },
      {
        bookId: 'audio-compendium-4',
        title: 'Policy Frameworks for Digital Governance',
        authorName: 'Meera Deshmukh',
        hasAudio: true,
        format: 'summary' as const,
        durationMinutes: 18,
        language: 'bilingual',
        stream: 'Public Policy',
        sampleUrl: 'https://actions.google.com/sounds/v1/ambiences/meadow_morning.ogg',
      },
    ];

    for (const b of demoBadges) {
      defaultScreenApisStore.setAudioBadge(b);
    }
    badges = defaultScreenApisStore.listAudioBadges({ language, stream, maxDuration });
  }

  return NextResponse.json({ ok: true, badges, total: badges.length });
}
