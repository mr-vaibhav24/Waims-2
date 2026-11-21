import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BookOpen, CheckCircle2, Download, Eye, Headphones, Share2 } from 'lucide-react';
import { defaultAnalyticsEngine, defaultDownloadsPrintStore } from '@waims/db';
import { getStudioAccess } from '../../../components/studio/guard';
import { TrendChart } from '../../../components/studio/trend-chart';

/*
 * P3-T09 author analytics: the signed-in author's own published works only. Numbers come from the
 * analytics engine (consented, non-bot reader events); nothing is estimated or made up.
 */
export const dynamic = 'force-dynamic';
const RANGES = [7, 30, 90] as const;

export default async function AuthorAnalytics({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const access = await getStudioAccess();
  if (access.redirectTo) redirect(access.redirectTo);
  const sp = await searchParams;
  const days = RANGES.find((d) => String(d) === sp.days) ?? 30;

  const mine = defaultDownloadsPrintStore.listBooksForOwner(access.user.id);
  const data = mine.length
    ? defaultAnalyticsEngine.getAuthorAnalyticsSeries(access.user.id, days, mine.map((b) => ({ id: b.bookId, title: b.title })))
    : null;
  const n = (v: number) => v.toLocaleString('en-IN');

  const tiles = data ? [
    { label: 'Views', value: n(data.summary.totalViews), icon: Eye },
    { label: 'Reads started', value: n(data.summary.totalReads), icon: BookOpen },
    { label: 'Finished', value: `${data.summary.completionRatePct}%`, hint: `${n(data.summary.totalCompletions)} readers`, icon: CheckCircle2 },
    { label: 'Listening', value: `${n(Math.round(data.summary.totalListenMinutes))} min`, icon: Headphones },
    { label: 'Downloads', value: n(data.summary.totalDownloads), icon: Download },
    { label: 'Shares', value: n(data.summary.totalShares), icon: Share2 },
  ] : [];

  return (
    <>
      <div className="p-head">
        <div>
          <h1>Analytics</h1>
          <p className="sub">How readers find and read your published work. Only readers who allowed analytics are counted.</p>
        </div>
        {data && (
          <div className="p-actions">
            <div className="seg" role="group" aria-label="Time range">
              {RANGES.map((d) => (
                <Link key={d} href={`/studio/analytics?days=${d}`} aria-current={d === days ? 'true' : undefined} className={`seg-link${d === days ? ' on' : ''}`}>{d} days</Link>
              ))}
            </div>
            <a className="p-btn" href={`/studio/analytics/export?days=${days}`} download><Download size={14} aria-hidden="true" />Export CSV</a>
          </div>
        )}
      </div>

      {!data ? (
        <section className="p-card solid grid place-items-center gap-2 py-14 text-center">
          <BookOpen size={28} aria-hidden="true" className="text-ink-2" />
          <h2 className="text-[16px] font-semibold">No published work yet</h2>
          <p className="max-w-[44ch] text-[13px] text-ink-2">Analytics start once your first book or article is published and readers open it.</p>
          <Link href="/studio/books" className="p-btn primary mt-2">Go to my books</Link>
        </section>
      ) : (
        <div className="grid gap-4">
          <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-label={`Totals for the last ${days} days`}>
            {tiles.map(({ label, value, hint, icon: I }) => (
              <div key={label} className="p-card solid grid content-start gap-1">
                <div className="flex items-center gap-1.5 text-[12px] text-ink-2"><I size={13} aria-hidden="true" />{label}</div>
                <div className="text-[22px] font-semibold tabular-nums tracking-tight">{value}</div>
                {hint && <div className="text-[11.5px] text-ink-2">{hint}</div>}
              </div>
            ))}
          </section>

          <TrendChart series={data.dailySeries} days={days} />

          <section className="p-card solid">
            <div className="p-card-title"><h3>By publication</h3><span className="text-[12px] text-ink-2">Last {days} days</span></div>
            <div className="overflow-x-auto" role="region" aria-label="Analytics by publication" tabIndex={0}>
              <table className="p-table w-full text-[13px]">
                <thead><tr><th scope="col" className="text-left">Title</th><th scope="col" className="text-right">Views</th><th scope="col" className="text-right">Reads</th><th scope="col" className="text-right">Finished</th><th scope="col" className="text-right">Listening (min)</th><th scope="col" className="text-right">Downloads</th></tr></thead>
                <tbody>
                  {data.publications.map((p) => (
                    <tr key={p.publicationId}>
                      <td>{p.title}</td>
                      <td className="text-right tabular-nums">{n(p.views)}</td>
                      <td className="text-right tabular-nums">{n(p.reads)}</td>
                      <td className="text-right tabular-nums">{n(p.completions)}</td>
                      <td className="text-right tabular-nums">{n(Math.round(p.listenMinutes))}</td>
                      <td className="text-right tabular-nums">{n(p.downloads)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <p className="text-[12px] text-ink-2">Where readers come from (search, institutions, social) will appear here once referrer tracking is added.</p>
        </div>
      )}
    </>
  );
}
