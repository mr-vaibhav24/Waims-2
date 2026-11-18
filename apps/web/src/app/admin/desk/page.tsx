import Link from 'next/link';
import { defaultEditorialDeskEngine, defaultEditorProfileStore } from '@waims/db';
import { can, EditorialWorkTypeSchema, type UserRole } from '@waims/types';
import { Dropdown } from '@waims/ui';
import { Inbox, Search } from 'lucide-react';
import { getPanelAccess } from '../../../components/panel/guard';
import { COLUMNS, TicketCard, WORK_TYPE } from './shared';
import { SweepButton } from './forms';

/*
 * Editorial desk board (P2-T21b): every review request as a card in its stage column, with
 * assignee and SLA state. Filters in the URL. Admins with editorial.assign only.
 */
export const dynamic = 'force-dynamic';

export default async function DeskBoard({ searchParams }: { searchParams: Promise<{ editor?: string; type?: string; overdue?: string; q?: string }> }) {
  const sp = await searchParams;
  const access = await getPanelAccess();
  const me = { id: access.user.id, role: access.user.role as UserRole };
  if (!can(me, 'editorial.assign')) return <p className="p-card solid text-[13.5px] text-ink-2">The board is for desk managers. Editors: open <Link className="text-accent" href="/admin/desk/mine">My queue</Link>.</p>;
  const type = EditorialWorkTypeSchema.safeParse(sp.type);
  const q = (sp.q ?? '').trim().slice(0, 100);
  const board = defaultEditorialDeskEngine.getBoard({ editorId: sp.editor || undefined, workType: type.success ? type.data : undefined, overdueOnly: sp.overdue === '1', search: q || undefined });
  const editors = defaultEditorProfileStore.listEditors().map((e) => ({ value: e.userId, label: e.displayName }));
  const total = COLUMNS.reduce((n, [k]) => n + (board[k]?.length ?? 0), 0);

  return (
    <>
      <div className="p-head">
        <div><h1>Editorial desk</h1><p className="sub">{total} tickets · requests are routed automatically: articles and papers to junior editors, books to junior then senior.</p></div>
        <div className="flex gap-2"><Link href="/admin/desk/workload" className="p-btn">Workload</Link><SweepButton /></div>
      </div>

      <form method="get" role="search" className="p-card glass flex flex-wrap items-end gap-3 !py-3">
        <div className="p-field min-w-[200px] flex-1"><label htmlFor="d-q">Search</label><div className="p-affix"><Search size={15} className="wi" aria-hidden="true" /><input id="d-q" name="q" type="search" defaultValue={q} placeholder="Title or ED- number" maxLength={100} /></div></div>
        <div className="p-field w-[180px]"><label htmlFor="d-ed">Editor</label><Dropdown id="d-ed" name="editor" defaultValue={sp.editor ?? ''} options={[{ value: '', label: 'Everyone' }, ...editors]} /></div>
        <div className="p-field w-[180px]"><label htmlFor="d-t">Work type</label><Dropdown id="d-t" name="type" defaultValue={type.success ? type.data : ''} options={[{ value: '', label: 'All types' }, ...Object.entries(WORK_TYPE).map(([value, label]) => ({ value, label }))]} /></div>
        <label className="p-check pb-2"><input type="checkbox" name="overdue" value="1" defaultChecked={sp.overdue === '1'} /> <span>Overdue only</span></label>
        <button type="submit" className="p-btn primary">Apply</button>
      </form>

      {total === 0 ? (
        <div className="p-card solid flex flex-col items-center gap-2 py-12 text-center">
          <Inbox size={26} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-ink">No review requests{q || sp.editor || sp.type || sp.overdue ? ' match these filters' : ' yet'}</p>
          <p className="text-[13px] text-ink-2">Requests appear here when authors submit their work for review.</p>
        </div>
      ) : (
        <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2" aria-label="Board">
          {COLUMNS.map(([key, label]) => (
            <section key={key} className="flex w-[260px] flex-none flex-col gap-2 rounded-[14px] bg-[var(--p-surface-2)] p-2" aria-label={label}>
              <h2 className="flex items-center justify-between px-1 pt-1 text-[12.5px] font-semibold uppercase tracking-wide text-ink-2">{label}<span className="p-badge !h-5">{board[key]?.length ?? 0}</span></h2>
              {(board[key] ?? []).map((t) => <TicketCard key={t.id} t={t} />)}
            </section>
          ))}
        </div>
      )}
    </>
  );
}
