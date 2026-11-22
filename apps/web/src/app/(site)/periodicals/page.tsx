import type { Metadata } from 'next';
import { defaultScreenApisStore } from '@waims/db';
import type { PeriodicalIssue } from '@waims/types';
import { breadcrumbs, JsonLd, SITE_URL } from '../../../components/site/json-ld';
import { PeriodicalsView } from '../../../components/periodicals/periodicals-view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Journals, Periodicals & Calls for Papers | WAIMS Academic Press',
  description:
    'Peer-reviewed scholarly journals, annual magazines, ISSN issue archives, and active calls for papers with blind peer review.',
  alternates: { canonical: '/periodicals' },
};

export default function PeriodicalsPage() {
  const periodicals = defaultScreenApisStore.getPeriodicals();

  const issuesMap: Record<string, PeriodicalIssue[]> = {};
  for (const p of periodicals) {
    issuesMap[p.id] = defaultScreenApisStore.getPeriodicalIssues(p.id);
  }

  const cfps = defaultScreenApisStore.getAllCallForPapers();

  return (
    <>
      <section className="pub-sec !pt-10" aria-labelledby="periodicals-h">
        <span className="eyebrow">ISSN Scholarly Periodicals</span>
        <h1
          id="periodicals-h"
          className="mt-2 max-w-3xl text-[clamp(28px,3.8vw,44px)] font-bold tracking-tight text-ink"
        >
          Refereed Journals, Magazines & Calls for Papers
        </h1>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-ink-2">
          Discover verified academic research across our quarterly refereed journals and bimonthly reviews.
          Every issue is registered with international ISSN and Crossref DOI metadata for open discovery.
        </p>
      </section>

      <section className="pub-sec !pt-0">
        <PeriodicalsView
          initialPeriodicals={periodicals}
          initialIssuesMap={issuesMap}
          initialCfps={cfps}
        />
      </section>

      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'WAIMS Scholarly Periodicals',
            url: `${SITE_URL}/periodicals`,
          },
          breadcrumbs([
            ['Home', '/'],
            ['Periodicals', '/periodicals'],
          ]),
          ...periodicals.map((p) => ({
            '@context': 'https://schema.org',
            '@type': 'Periodical',
            name: p.title,
            issn: p.issn,
            url: `${SITE_URL}/periodicals/${p.id}`,
            publisher: {
              '@type': 'Organization',
              name: 'WAIMS Academic Press',
            },
          })),
        ]}
      />
    </>
  );
}
