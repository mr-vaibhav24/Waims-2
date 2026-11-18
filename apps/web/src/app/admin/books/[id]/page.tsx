import Link from 'next/link';
import { notFound } from 'next/navigation';
import { defaultBlankBookStore } from '@waims/db';
import { ArrowLeft } from 'lucide-react';

/* Panel: one blank (team) book: capacity, sections, intro and submissions (real store data). */
export const dynamic = 'force-dynamic';

const TONE: Record<string, string> = { open: 'ok', filling: 'info', full: 'warn', closed: '', launched: 'brand', draft: '' };
const inr = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

export default async function BookDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) notFound();
  const b = defaultBlankBookStore.getBook(id);
  if (!b) notFound();

  return (
    <>
      <div className="p-page-title">
        <Link href="/admin/books" className="p-back" aria-label="Back to books"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <h1 className="truncate">{b.title}</h1>
        <span className={`p-badge ${TONE[b.status] ?? ''} capitalize`}>{b.status}</span>
      </div>
      <div className="p-layout">
        <div className="main">
          <section className="p-card solid">
            <div className="p-card-title"><h3>About this book</h3></div>
            {b.subtitle && <p className="text-[14px] font-medium text-ink">{b.subtitle}</p>}
            <dl className="mt-2 grid gap-3 text-[13px] sm:grid-cols-3">
              <div><dt className="text-ink-2">Scope</dt><dd className="text-ink">{b.introPage.scopeCoverage}</dd></div>
              <div><dt className="text-ink-2">Promotes</dt><dd className="text-ink">{b.introPage.promotes}</dd></div>
              <div><dt className="text-ink-2">Includes</dt><dd className="text-ink">{b.introPage.includes}</dd></div>
            </dl>
            {b.introPage.callForChapters && <p className="mt-3 rounded-[10px] bg-[var(--p-surface-2)] p-3 text-[13px] text-ink">{b.introPage.callForChapters}</p>}
          </section>

          <section className="p-card solid !p-0 overflow-x-auto">
            <div className="p-card-title px-4 pt-4"><h3>Sections</h3><span className="text-[12px] text-ink-2">{b.sections.length}</span></div>
            {b.sections.length === 0 ? <p className="px-4 pb-5 text-[13px] text-ink-2">No sections defined.</p> : (
              <table className="p-table">
                <thead><tr><th>Section</th><th>Pages</th><th>Accepted chapters</th></tr></thead>
                <tbody>{b.sections.map((s) => {
                  const pct = Math.min(100, Math.round((s.usedPages / Math.max(s.allocatedPages, 1)) * 100));
                  return (
                    <tr key={s.id}>
                      <td><b className="text-ink">{s.title}</b>{s.description && <span className="block text-[12px] text-ink-2">{s.description}</span>}</td>
                      <td className="min-w-[150px]"><div className="p-bar" role="progressbar" aria-label={`${s.title} pages used`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><span style={{ width: `${pct}%` }} /></div><span className="text-[12px] tabular-nums text-ink-2">{s.usedPages}/{s.allocatedPages}</span></td>
                      <td className="tabular-nums">{s.acceptedChapterIds.length}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
            )}
          </section>
        </div>
        <aside className="aside">
          <section className="p-card glass grid gap-2">
            <div className="p-card-title"><h3>Capacity</h3></div>
            <div className="p-bar" role="progressbar" aria-label="Book capacity used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(b.percentFull)}><span style={{ width: `${b.percentFull}%` }} /></div>
            <p className="text-[13px] tabular-nums text-ink">{b.usedPages} used · {b.reservedPages} reserved · {b.remainingPages} free of {b.capacityPages} pages</p>
          </section>
          <section className="p-card solid">
            <div className="p-card-title"><h3>Details</h3></div>
            <dl className="grid gap-2 text-[13px]">
              {[['Theme', b.theme], ['Stream', String(b.stream).replace(/_/g, ' ')], ['Language', b.language], ['Geography', b.targetGeography], ['Minimum Qrate', String(b.minQrateScore)], ['Price', `${inr(b.priceInr)} · $${b.priceUsd}`], ['ISBN', b.isbn ?? 'Not assigned']].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3"><dt className="text-ink-2">{k}</dt><dd className="text-right capitalize text-ink">{v}</dd></div>
              ))}
            </dl>
          </section>
          <section className="p-card solid">
            <div className="p-card-title"><h3>Submissions</h3></div>
            <p className="text-[13px] tabular-nums text-ink">{b.totalSubmissionsReceived} received · {b.totalSubmissionsAccepted} accepted · {b.totalSubmissionsRejected} rejected</p>
            <p className="text-[12px] text-ink-2">Acceptance rate {b.acceptanceRatePercent}%</p>
          </section>
        </aside>
      </div>
    </>
  );
}
