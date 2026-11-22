import type { Metadata } from 'next';
import { defaultScreenApisStore } from '@waims/db';
import { breadcrumbs, JsonLd, SITE_URL } from '../../../components/site/json-ld';
import { BroadcastsView } from '../../../components/broadcasts/broadcasts-view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Academic Broadcasts & Author Interviews | WAIMS Academic Press',
  description:
    'Watch and listen to in-depth research dialogues, monograph reviews, and scholarly interviews with leading Indian authors and scientists.',
  alternates: { canonical: '/broadcasts' },
};

export default function BroadcastsPage() {
  defaultScreenApisStore.ensureSeeded();
  const episodes = defaultScreenApisStore.getBroadcastEpisodes();

  const videoLdData = episodes.map((ep) => ({
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: ep.title,
    description: ep.description,
    thumbnailUrl: `https://img.youtube.com/vi/${ep.youtubeId}/hqdefault.jpg`,
    uploadDate: ep.publishedAt,
    duration: `PT${ep.durationMinutes}M`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${ep.youtubeId}`,
    author: {
      '@type': 'Person',
      name: ep.authorName,
    },
  }));

  return (
    <>
      <section className="pub-sec !pt-10" aria-labelledby="broadcasts-h">
        <span className="eyebrow">WAIMS Video & Audio Broadcasts</span>
        <h1
          id="broadcasts-h"
          className="mt-2 max-w-3xl text-[clamp(28px,3.8vw,44px)] font-bold tracking-tight text-ink"
        >
          Scholar Dialogues, Monograph Debates & Audio Editions
        </h1>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-ink-2">
          Recorded broadcast interviews with authors of peer-reviewed books and Qrate certified monographs.
          Features privacy-enhanced video streams, interactive chapters, searchable transcripts, and AI-synthesized audio summaries.
        </p>
      </section>

      <section className="pub-sec !pt-0">
        <BroadcastsView initialEpisodes={episodes} />
      </section>

      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'WAIMS Academic Broadcasts',
            url: `${SITE_URL}/broadcasts`,
          },
          breadcrumbs([
            ['Home', '/'],
            ['Broadcasts', '/broadcasts'],
          ]),
          ...videoLdData,
        ]}
      />
    </>
  );
}
