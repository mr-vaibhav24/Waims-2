import Link from 'next/link';
import { notFound } from 'next/navigation';
import { defaultQrateStore, STANDARD_QRATE_DIMENSIONS } from '@waims/db';
import { can, type UserRole } from '@waims/types';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { getPanelAccess } from '../../../../../components/panel/guard';
import { QRATE_STATUS } from '../../shared';
import { QrateChecklist, type DimRow } from '../qrate-form';

/* P2-T15 UI: assessor checklist for one Qrate assessment (blinded: no author identity shown). */
export const dynamic = 'force-dynamic';

export default async function QrateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await getPanelAccess();
  if (!can({ id: access.user.id, role: access.user.role as UserRole }, 'qrate.assess')) notFound();
  const card = /^[0-9a-f-]{36}$/i.test(id) ? defaultQrateStore.getAssessment(id) : undefined;
  if (!card || card.assessmentId !== id) notFound();

  const [tone, label] = QRATE_STATUS[card.status] ?? ['', card.status];
  const locked = card.status === 'confirmed' || card.status === 'finalized';
  const dims: DimRow[] = card.dimensions.map((d) => {
    const cfg = STANDARD_QRATE_DIMENSIONS[d.dimension];
    return { key: d.dimension, name: cfg?.name ?? d.dimension, description: cfg?.description ?? '', isLens: !!cfg?.isLens, score: d.score, isNa: d.isNa, notes: d.assessorNotes, strengths: d.strengths, weaknesses: d.weaknesses, evidence: d.evidenceQuotes };
  });

  return (
    <>
      <div className="p-page-title">
        <Link href="/admin/review/qrate" className="p-back" aria-label="Back to Qrate assessments"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <h1 className="truncate">{card.bookTitle}</h1>
        <span className={`p-badge ${tone}`}>{label}</span>
      </div>
      <div className="p-layout">
        <div className="main"><QrateChecklist assessmentId={card.assessmentId} dims={dims} locked={locked} /></div>
        <aside className="aside">
          <section className="p-card glass">
            <div className="p-card-title"><h3>Current score</h3></div>
            <div className="flex items-baseline gap-2"><span className="text-[34px] font-bold tabular-nums text-ink">{card.overallScore.toFixed(1)}</span><span className="p-badge brand">{card.gradeBand}</span></div>
            <p className="mt-1 text-[12px] text-ink-2">Recalculated with weights when you confirm.</p>
          </section>
          <section className="p-card solid">
            <div className="p-card-title"><h3>AI summary</h3></div>
            <p className="text-[13px] text-ink">{card.summaryStatement}</p>
            {card.actionableSuggestions.length > 0 && <ul className="mt-2 list-disc pl-4 text-[12.5px] text-ink-2">{card.actionableSuggestions.map((s) => <li key={s}>{s}</li>)}</ul>}
          </section>
          {card.unSdgAlignments.length > 0 && (
            <section className="p-card solid">
              <div className="p-card-title"><h3>UN SDG alignment</h3></div>
              <div className="flex flex-wrap gap-1.5">{card.unSdgAlignments.map((g) => <span key={g.goalNumber} className="p-badge info" title={g.description}>SDG {g.goalNumber} · {g.goalName}</span>)}</div>
            </section>
          )}
          <section className="p-card solid flex gap-2 text-[12.5px] text-ink-2">
            <ShieldCheck size={16} strokeWidth={1.75} className="flex-none text-ok" aria-hidden="true" />
            <p>Blinded review: author identity is hidden. Qrate is independent of payment.{card.assessorName && <> Confirmed by <b className="text-ink">{card.assessorName}</b>.</>}</p>
          </section>
        </aside>
      </div>
    </>
  );
}
