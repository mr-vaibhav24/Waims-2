import type { Metadata } from 'next';
import { defaultScreenApisStore } from '@waims/db';
import { breadcrumbs, JsonLd, newsArticle, SITE_URL } from '../../../components/site/json-ld';
import { NewsroomView } from '../../../components/newsroom/newsroom-view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Newsroom & Media Syndication | WAIMS Academic Press',
  description:
    'Official newsroom, academic launch announcements, and media syndications from WAIMS Academic Press and partner institutions.',
  alternates: { canonical: '/newsroom' },
};

export default function NewsroomPage() {
  const releases = defaultScreenApisStore.getPressReleases();

  const newsLdData = releases
    .filter((r) => r.status === 'distributed')
    .map((r) =>
      newsArticle({
        headline: r.headline,
        body: r.body,
        datePublished: r.createdAt,
        url: `${SITE_URL}/newsroom/${r.id}`,
        outlets: r.targetOutlets,
      })
    );

  return (
    <>
      <section className="pub-sec !pt-10" aria-labelledby="newsroom-h">
        <span className="eyebrow">Public Newsroom</span>
        <h1
          id="newsroom-h"
          className="mt-2 max-w-3xl text-[clamp(28px,3.8vw,44px)] font-bold tracking-tight text-ink"
        >
          Research Launches, Announcements & Media Syndication
        </h1>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-ink-2">
          Official press releases from WAIMS Academic Press, affiliated research institutions, and authors.
          Distributed to national press wires and indexed for open scholarly citation.
        </p>
      </section>

      <section className="pub-sec !pt-0">
        <NewsroomView initialReleases={releases} />
      </section>

      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'WAIMS Newsroom',
            url: `${SITE_URL}/newsroom`,
          },
          breadcrumbs([
            ['Home', '/'],
            ['Newsroom', '/newsroom'],
          ]),
          ...newsLdData,
        ]}
      />
    </>
  );
}
