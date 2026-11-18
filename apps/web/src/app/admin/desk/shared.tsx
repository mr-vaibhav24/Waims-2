import Link from 'next/link';
import type { ReviewTicketRecord } from '@waims/types';
import { AlarmClock, CircleAlert } from 'lucide-react';

/* Shared bits for the editorial desk: labels, SLA state, ticket card. */
export const COLUMNS = [
  ['new', 'New'], ['junior_review', 'Junior review'], ['senior_review', 'Senior review'],
  ['changes_requested', 'Changes requested'], ['approved', 'Approved'], ['rejected', 'Rejected'],
] as const;
export const WORK_TYPE: Record<string, string> = {
  article: 'Article', research_paper: 'Research paper', white_paper: 'White paper', chapter: 'Chapter',
  book: 'Book', team_book: 'Team book', institutional_book: 'Institutional book',
};

export function slaState(t: ReviewTicketRecord, now = Date.now()): { tone: '' | 'warn' | 'danger'; label: string } {
  if (!t.dueAt || t.column === 'approved' || t.column === 'rejected') return { tone: '', label: '' };
  const due = Date.parse(t.dueAt);
  const days = Math.ceil((due - now) / 86_400_000);
  if (t.slaOverdueAt || due < now) return { tone: 'danger', label: 'Overdue' };
  if (t.slaWarningSentAt || days <= 1) return { tone: 'warn', label: days <= 0 ? 'Due today' : 'Due tomorrow' };
  return { tone: '', label: `Due in ${days} days` };
}

export const waitingLabel = (t: ReviewTicketRecord) => (!t.assignedEditorId && t.currentStage ? `Waiting for a ${t.currentStage === 'senior_review' ? 'senior' : 'junior'} editor` : null);

export const initials = (n: string | null) => (n ?? '?').split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();

export function TicketCard({ t, draggable }: { t: ReviewTicketRecord; draggable?: boolean }) {
  const sla = slaState(t);
  return (
    <Link href={`/admin/desk/${t.id}`} draggable={draggable} data-ticket={t.id}
      className={`p-card p-lift block !p-3 text-inherit no-underline ${sla.tone === 'danger' ? 'ring-1 ring-[var(--p-danger,#B91C1C)]/40' : ''}`}>
      <span className="flex items-center gap-2 text-[11.5px] text-ink-2"><span className="font-mono">{t.ticketNumber}</span><span className="p-badge !h-5 !text-[11px]">{WORK_TYPE[t.workType] ?? t.workType}</span></span>
      <span className="mt-1 line-clamp-2 block text-[13.5px] font-semibold leading-snug text-ink">{t.title}</span>
      <span className="mt-2 flex items-center gap-2 text-[12px] text-ink-2">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-accent-soft text-[10.5px] font-semibold text-accent" title={t.assignedEditorName ?? 'Unassigned'} aria-hidden="true">{initials(t.assignedEditorName)}</span>
        <span className={`truncate ${t.assignedEditorId ? '' : 'text-warn'}`}>{t.assignedEditorName ?? waitingLabel(t) ?? 'Unassigned'}</span>
        {sla.label && <span className={`p-badge ${sla.tone} ml-auto !h-5 !text-[11px]`}>{sla.tone === 'danger' ? <CircleAlert size={11} aria-hidden="true" /> : <AlarmClock size={11} aria-hidden="true" />}{sla.label}</span>}
      </span>
    </Link>
  );
}
