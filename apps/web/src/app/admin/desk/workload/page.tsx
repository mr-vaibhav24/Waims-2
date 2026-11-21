import Link from 'next/link';
import { defaultEditorialDeskEngine, defaultEditorProfileStore } from '@waims/db';
import { can, type UserRole } from '@waims/types';
import { ArrowLeft } from 'lucide-react';
import { getPanelAccess } from '../../../../components/panel/guard';
import { WorkloadLanes } from '../forms';
import { slaState } from '../shared';

/* Workload: one lane per editor with load and open tickets; drag a ticket to another editor to reassign. */
export const dynamic = 'force-dynamic';

export default async function WorkloadPage() {
  const access = await getPanelAccess();
  const me = { id: access.user.id, role: access.user.role as UserRole };
  if (!can(me, 'editorial.assign')) return <p className="p-card solid text-[13.5px] text-ink-2">Only desk managers can see the workload view.</p>;
  const summary = defaultEditorialDeskEngine.getWorkload();
  const board = defaultEditorialDeskEngine.getBoard({});
  const open = [...board.new, ...board.junior_review, ...board.senior_review, ...board.changes_requested];
  const lanes = summary.map((w) => ({
    id: w.userId, name: w.displayName, tier: w.tier, status: w.status, pct: w.utilizationPct, overdue: w.overdueCount,
    load: `${w.openTicketsCount} open · ${w.currentLoadPoints}/${w.weeklyCapacityPoints} points`,
    tickets: open.filter((t) => t.assignedEditorId === w.userId).map((t) => ({ id: t.id, number: t.ticketNumber, title: t.title, overdue: slaState(t).tone === 'danger' })),
  }));
  const editors = defaultEditorProfileStore.listEditors().map((e) => ({ value: e.userId, label: `${e.displayName} (${e.tier})` }));
  const unassigned = open.filter((t) => !t.assignedEditorId);

  return (
    <div className="grid gap-4">
      <div className="p-head">
        <div>
          <Link href="/admin/desk" className="p-link mb-1 inline-flex items-center gap-1 text-[13px]"><ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />Editorial desk</Link>
          <h1>Workload</h1>
          <p className="sub">Drag a ticket onto another editor to reassign it (you will be asked for a reason). Keyboard: open the ticket and use Reassign.</p>
        </div>
      </div>
      {unassigned.length > 0 && <p className="rounded-[10px] bg-warn-bg px-3 py-2 text-[13px] text-warn" role="status">{unassigned.length} ticket(s) waiting for an available editor. Add editors or end someone&apos;s leave.</p>}
      {lanes.length === 0 ? <p className="p-card solid text-[13.5px] text-ink-2">No editors yet. <Link className="text-accent" href="/admin/editors">Add editors</Link>.</p> : <WorkloadLanes lanes={lanes} editors={editors} />}
    </div>
  );
}
