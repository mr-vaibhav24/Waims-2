import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { defaultScreenApisStore } from '@waims/db';
import { ArrowLeft, Radio, Calendar, BookOpen } from 'lucide-react';
import { breadcrumbs, JsonLd, newsArticle, SITE_URL } from '../../../../components/site/json-ld';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const release = defaultScreenApisStore.getPressReleaseById(id);
  if (!release) return { title: 'Press Release Not Found' };

  return {
    title: `${release.headline} | WAIMS Newsroom`,
    description: release.body.slice(0, 160),
    alternates: { canonical: `/newsroom/${id}` },
    openGraph: {
      title: release.headline,
      description: release.body.slice(0, 160),
      type: 'article',
      publishedTime: release.createdAt,
    },
  };
}

export default async function PressReleaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const release = defaultScreenApisStore.getPressReleaseById(id);
  if (!release) notFound();

  const formattedDate = new Date(release.createdAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <>
      <article className="pub-sec !pt-10">
        <Link
          href="/newsroom"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-2 hover:text-accent mb-6 transition"
        >
          <ArrowLeft size={16} /> Back to Newsroom
        </Link>

        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className={`p-badge ${release.status === 'distributed' ? 'ok' : 'warn'}`}>
            {release.status === 'distributed' ? 'Official Wire Release' : 'Pending Editorial Approval'}
          </span>
          <span className="flex items-center gap-1 text-ink-2">
            <Calendar size={13} /> {formattedDate}
          </span>
        </div>

        <h1 className="mt-4 max-w-4xl text-[clamp(26px,3.5vw,40px)] font-bold tracking-tight text-ink">
          {release.headline}
        </h1>

        <div className="mt-4 flex flex-wrap items-center gap-3 border-y border-[var(--p-border)] py-3 text-[13px] text-ink-2">
          <div className="flex items-center gap-1.5">
            <Radio size={14} className="text-accent" />
            <span className="font-semibold text-ink">Syndicated Wires:</span>
            <span>{release.targetOutlets.join(' · ')}</span>
          </div>

          {release.bookId && (
            <div className="ml-auto flex items-center gap-1.5">
              <BookOpen size={14} className="text-accent" />
              <Link href={`/books/${release.bookId}`} className="text-accent hover:underline">
                View Publication
              </Link>
            </div>
          )}
        </div>

        <div className="prose prose-stone dark:prose-invert mt-8 max-w-3xl">
          <div className="whitespace-pre-line text-[16px] leading-relaxed text-ink">
            {release.body}
          </div>
        </div>

        <section className="mt-12 rounded-[14px] border border-[var(--p-border)] bg-[var(--p-card-bg)] p-6">
          <h2 className="text-[15px] font-semibold text-ink">About WAIMS Academic Press</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">
            WAIMS is a modern academic publishing infrastructure providing verified peer review, DOI assignment,
            bilingual English/Hindi publication distribution, and automated NAAC/NIRF accreditation analytics.
          </p>
        </section>
      </article>

      <JsonLd
        data={[
          newsArticle({
            headline: release.headline,
            body: release.body,
            datePublished: release.createdAt,
            url: `${SITE_URL}/newsroom/${release.id}`,
            outlets: release.targetOutlets,
          }),
          breadcrumbs([
            ['Home', '/'],
            ['Newsroom', '/newsroom'],
            [release.headline, `/newsroom/${release.id}`],
          ]),
        ]}
      />
    </>
  );
}
