import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { defaultScreenApisStore } from '@waims/db';
import { ArrowLeft, Calendar, Layers, Users } from 'lucide-react';
import { breadcrumbs, JsonLd, SITE_URL } from '../../../../components/site/json-ld';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const periodical = defaultScreenApisStore.getPeriodicalById(id);
  if (!periodical) return { title: 'Periodical Not Found' };

  return {
    title: `${periodical.title} (ISSN: ${periodical.issn}) | WAIMS Press`,
    description: periodical.description,
    alternates: { canonical: `/periodicals/${id}` },
  };
}

export default async function PeriodicalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const periodical = defaultScreenApisStore.getPeriodicalById(id);
  if (!periodical) notFound();

  const issues = defaultScreenApisStore.getPeriodicalIssues(id);
  const cfps = defaultScreenApisStore.getCallForPapers(id);

  return (
    <>
      <article className="pub-sec !pt-10">
        <Link
          href="/periodicals"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-2 hover:text-accent mb-6 transition"
        >
          <ArrowLeft size={16} /> Back to Periodicals Archive
        </Link>

        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className={`p-badge ${periodical.type === 'journal' ? 'ok' : 'accent'}`}>
            {periodical.type === 'journal' ? 'Refereed Journal' : 'Academic Magazine'}
          </span>
          <span className="font-mono font-bold text-ink">ISSN: {periodical.issn}</span>
          <span className="text-ink-2">· {periodical.frequency}</span>
        </div>

        <h1 className="mt-4 max-w-4xl text-[clamp(26px,3.5vw,40px)] font-bold tracking-tight text-ink">
          {periodical.title}
        </h1>

        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-ink-2">
          {periodical.description}
        </p>

        {/* Editorial Board */}
        <section className="mt-8 rounded-[14px] border border-[var(--p-border)] bg-[var(--p-card-bg)] p-6">
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-ink">
            <Users size={16} className="text-accent" />
            Editorial Board & Referees
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {periodical.editorialBoard.map((member) => (
              <span
                key={member}
                className="rounded-full border border-[var(--p-border)] bg-[var(--p-bg)] px-3 py-1 text-[12.5px] font-medium text-ink"
              >
                {member}
              </span>
            ))}
          </div>
        </section>

        {/* Calls for Papers if any */}
        {cfps.length > 0 && (
          <section className="mt-8">
            <h2 className="text-[18px] font-bold text-ink">Current Calls for Papers</h2>
            <div className="mt-4 grid gap-4">
              {cfps.map((cfp) => (
                <div
                  key={cfp.id}
                  className="rounded-[12px] border border-accent/30 bg-accent/5 p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="p-badge ok">Open Call for Papers</span>
                    <span className="text-[12px] font-semibold text-amber-600 dark:text-amber-400">
                      Deadline: {new Date(cfp.deadline).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                  <h3 className="mt-2 text-[16px] font-bold text-ink">{cfp.title}</h3>
                  <p className="mt-1 text-[13.5px] text-ink-2">{cfp.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Full Issues Archive */}
        <section className="mt-10">
          <h2 className="flex items-center gap-2 text-[20px] font-bold text-ink">
            <Layers size={18} className="text-accent" />
            Published Volume & Issue Archive ({issues.length})
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {issues.map((issue) => (
              <div
                key={issue.id}
                className="flex flex-col justify-between rounded-[12px] border border-[var(--p-border)] bg-[var(--p-card-bg)] p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between text-[12px] text-ink-2">
                    <span className="font-bold text-accent">
                      Volume {issue.volume}, Issue {issue.issueNumber}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar size={12} />
                      {new Date(issue.publicationDate).toLocaleDateString('en-IN', {
                        month: 'long',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                  <h3 className="mt-2 text-[16px] font-semibold text-ink">{issue.title}</h3>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--p-border)] pt-3 text-[12px] text-ink-2">
                  <span>{issue.articlesCount} Articles</span>
                  <span className="font-semibold text-accent">ISSN: {periodical.issn}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </article>

      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'Periodical',
            name: periodical.title,
            issn: periodical.issn,
            url: `${SITE_URL}/periodicals/${periodical.id}`,
            publisher: {
              '@type': 'Organization',
              name: 'WAIMS Academic Press',
            },
          },
          breadcrumbs([
            ['Home', '/'],
            ['Periodicals', '/periodicals'],
            [periodical.title, `/periodicals/${periodical.id}`],
          ]),
        ]}
      />
    </>
  );
}
