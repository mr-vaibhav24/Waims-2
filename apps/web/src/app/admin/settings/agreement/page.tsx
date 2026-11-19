import Link from 'next/link';
import { defaultPublishingAgreementStore } from '@waims/db';
import { AlertTriangle, ArrowLeft, BadgeCheck, History } from 'lucide-react';
import { getPanelAccess } from '../../../../components/panel/guard';
import { AgreementForm } from './form';

/* Publishing agreement: active version + history + publish a new version (super admin). */
export const dynamic = 'force-dynamic';

export default async function AgreementPage() {
  await getPanelAccess();
  const active = defaultPublishingAgreementStore.getActiveAgreement();
  const versions = defaultPublishingAgreementStore.listAgreementVersions();
  const fmt = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <>
      <div className="p-page-title">
        <Link href="/admin/settings" className="p-back" aria-label="Back to settings"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <h1>Publishing agreement</h1>
        {active.isNotForProduction ? <span className="p-badge warn">Draft · not for production</span> : <span className="p-badge ok">Lawyer approved</span>}
      </div>
      <div className="p-layout">
        <div className="main">
          {active.isNotForProduction && (
            <section className="p-card solid flex gap-3 border-l-4 !border-l-[#D97706]">
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#D97706]" aria-hidden="true" />
              <p className="text-[13px] text-ink">The active agreement is a placeholder. Authors see a “Draft, awaiting legal review” label. Paste your lawyer’s text below and tick “Lawyer approved” before launch.</p>
            </section>
          )}
          <section className="p-card solid">
            <div className="p-card-title"><h3>Publish a new version</h3></div>
            <AgreementForm current={{ title: active.title, summary: active.plainSummary.join('\n'), body: active.bodyMarkdown }} />
          </section>
        </div>
        <aside className="aside">
          <section className="p-card glass">
            <div className="p-card-title"><h3>Active: v{active.version}</h3></div>
            <ul className="grid gap-1.5 text-[13px] text-ink">{active.plainSummary.map((s) => <li key={s} className="flex gap-2"><BadgeCheck size={14} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />{s}</li>)}</ul>
          </section>
          <section className="p-card solid">
            <div className="p-card-title"><h3><History size={15} aria-hidden="true" />Versions</h3></div>
            <ul className="grid gap-2 text-[13px]">
              {versions.map((v) => (
                <li key={v.version} className="flex items-center gap-2">
                  <b className="text-ink">v{v.version}</b>
                  <span className="text-ink-2">{fmt(v.effectiveFrom)}</span>
                  <span className={`ml-auto p-badge ${v.isNotForProduction ? 'warn' : 'ok'} !h-5 !text-[10.5px]`}>{v.isNotForProduction ? 'Draft' : 'Approved'}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11.5px] text-ink-2">Every acceptance records the exact version and its checksum, so old acceptances stay valid.</p>
          </section>
        </aside>
      </div>
    </>
  );
}
