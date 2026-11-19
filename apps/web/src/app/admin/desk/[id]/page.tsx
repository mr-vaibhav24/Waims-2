import Link from 'next/link';
import { notFound } from 'next/navigation';
import { defaultEditorialDeskEngine, defaultEditorProfileStore } from '@waims/db';
import { can, type UserRole } from '@waims/types';
import { ArrowLeft, FileText } from 'lucide-react';
import { getPanelAccess } from '../../../../components/panel/guard';
import { COLUMNS, slaState, waitingLabel, WORK_TYPE } from '../shared';
import { CertificateAdmin, DecisionForm, ReassignDialog } from '../forms';
import { certificateForSubmission } from '../../../../lib/certificates';

/* One review ticket: status, SLA, timeline, decision (assigned editor) and reassign (admins). */
export const dynamic = 'force-dynamic';

const ACTION_LABEL: Record<string, string> = {
  created: 'Request created', auto_assigned: 'Assigned automatically', reassigned: 'Reassigned',
  sla_auto_moved: 'Moved automatically (overdue)', admin_override: 'Admin override', sla_warning: 'Deadline reminder sent', sla_overdue: 'Marked overdue',
  approved: 'Approved', changes_requested: 'Changes requested', rejected: 'Rejected', stage_advanced: 'Moved to senior review',
};

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await getPanelAccess();
  const me = { id: access.user.id, role: access.user.role as UserRole };
  const t = /^[A-Za-z0-9_-]{1,80}$/.test(id) ? defaultEditorialDeskEngine.getTicketForActor(id, me) : null;
  if (!t) notFound();
  const sla = slaState(t);
  const col = COLUMNS.find(([k]) => k === t.column)?.[1] ?? t.column;
  const open = t.column !== 'approved' && t.column !== 'rejected';
  const canReassign = can(me, 'editorial.reassign') && (me.role === 'admin' || me.role === 'super_admin');
  const canDecide = open && t.currentStage && (t.assignedEditorId === me.id || me.role === 'admin' || me.role === 'super_admin');
  const editors = defaultEditorProfileStore.listEditors().filter((e) => e.userId !== t.assignedEditorId).map((e) => ({ value: e.userId, label: `${e.displayName} (${e.tier})` }));
  const nameOf = (uid?: string | null) => (uid ? defaultEditorProfileStore.getEditor(uid)?.displayName ?? 'Editor' : '—');
  const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <>
      <div className="p-page-title">
        <Link href="/admin/desk" className="p-back" aria-label="Back to the desk"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
        <h1 className="truncate">{t.title}</h1>
        <span className="p-badge">{t.currentStage && t.column === 'new' ? (t.currentStage === 'senior_review' ? 'Senior review' : 'Junior review') : col}</span>
        {waitingLabel(t) && <span className="p-badge warn">{waitingLabel(t)}</span>}
        {sla.label && <span className={`p-badge ${sla.tone}`}>{sla.label}</span>}
      </div>
      <div className="p-layout">
        <div className="main">
          <section className="p-card solid">
            <div className="p-card-title"><h3>Timeline</h3><span className="font-mono text-[12px] text-ink-2">{t.ticketNumber}</span></div>
            <ol className="relative grid gap-3 border-l border-[var(--p-border)] pl-4">
              {[...t.history].reverse().map((h) => (
                <li key={h.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-accent ring-4 ring-[var(--p-surface)]" aria-hidden="true" />
                  <p className="text-[13.5px] font-medium text-ink">{ACTION_LABEL[h.action] ?? h.action.replace(/_/g, ' ')}{h.toEditorId && <> → {nameOf(h.toEditorId)}</>}{h.fromEditorId && h.action === 'reassigned' && <span className="text-ink-2"> (from {nameOf(h.fromEditorId)})</span>}</p>
                  {h.reason && <p className="text-[12.5px] text-ink-2">“{h.reason}”</p>}
                  <p className="text-[11.5px] text-ink-2">{when(h.timestamp)}</p>
                </li>
              ))}
            </ol>
          </section>
          {canDecide && <section className="p-card solid"><div className="p-card-title"><h3>Decision</h3></div><DecisionForm ticketId={t.id} stage={t.currentStage ?? ''} /></section>}
        </div>
        <aside className="aside">
          <section className="p-card solid">
            <div className="p-card-title"><h3>Details</h3></div>
            <dl className="grid gap-2 text-[13px]">
              {[['Type', WORK_TYPE[t.workType] ?? t.workType], ['Author', t.authorName], ['Language', t.language.toUpperCase()], ['Stages', t.stages.map((s) => (s === 'senior_review' ? 'Senior' : 'Junior')).join(' → ')], ['Assigned to', t.assignedEditorName ?? waitingLabel(t) ?? '—'], ['Due', t.dueAt ? when(t.dueAt) : '—']].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3"><dt className="text-ink-2">{k}</dt><dd className="text-right text-ink">{v}</dd></div>
              ))}
            </dl>
            <div className="p-card-sep" />
            <Link href={`/admin/review/${t.submissionId}`} className="p-btn w-full justify-center"><FileText size={15} aria-hidden="true" />Open manuscript & comments</Link>
          </section>
          {t.column === 'approved' && (me.role === 'admin' || me.role === 'super_admin') && (() => { const c = certificateForSubmission(t.submissionId); return <section className="p-card glass"><div className="p-card-title"><h3>Acceptance certificate</h3></div><CertificateAdmin ticketId={t.id} regNo={c?.registrationNumber ?? null} status={c?.status ?? null} /></section>; })()}
          {canReassign && open && editors.length > 0 && <section className="p-card glass"><div className="p-card-title"><h3>Reassign</h3></div><ReassignDialog ticketId={t.id} title={t.title} editors={editors} /></section>}
        </aside>
      </div>
    </>
  );
}
