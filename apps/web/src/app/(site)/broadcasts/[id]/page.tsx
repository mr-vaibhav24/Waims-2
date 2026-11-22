import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { defaultScreenApisStore } from '@waims/db';
import { breadcrumbs, JsonLd } from '../../../../components/site/json-ld';
import { BroadcastDetailView } from '../../../../components/broadcasts/broadcast-detail-view';

interface BroadcastPageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: BroadcastPageProps): Promise<Metadata> {
  const { id } = await params;
  defaultScreenApisStore.ensureSeeded();
  const ep = defaultScreenApisStore.getBroadcastEpisodeById(id);

  if (!ep) {
    return { title: 'Broadcast Not Found | WAIMS Academic Press' };
  }

  return {
    title: `${ep.title} | WAIMS Academic Broadcasts`,
    description: ep.description,
    alternates: { canonical: `/broadcasts/${ep.slug || ep.id}` },
    openGraph: {
      title: ep.title,
      description: ep.description,
      images: [`https://img.youtube.com/vi/${ep.youtubeId}/hqdefault.jpg`],
    },
  };
}

export default async function BroadcastDetailPage({ params }: BroadcastPageProps) {
  const { id } = await params;
  defaultScreenApisStore.ensureSeeded();
  const ep = defaultScreenApisStore.getBroadcastEpisodeById(id);

  if (!ep) {
    notFound();
  }

  return (
    <>
      <section className="pub-sec !pt-10">
        <BroadcastDetailView episode={ep} />
      </section>

      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'VideoObject',
            name: ep.title,
            description: ep.description,
            thumbnailUrl: `https://img.youtube.com/vi/${ep.youtubeId}/hqdefault.jpg`,
            uploadDate: ep.publishedAt,
            duration: `PT${ep.durationMinutes}M`,
            embedUrl: `https://www.youtube-nocookie.com/embed/${ep.youtubeId}`,
            transcript: ep.transcript,
            author: {
              '@type': 'Person',
              name: ep.authorName,
            },
          },
          breadcrumbs([
            ['Home', '/'],
            ['Broadcasts', '/broadcasts'],
            [ep.title, `/broadcasts/${ep.slug || ep.id}`],
          ]),
        ]}
      />
    </>
  );
}
