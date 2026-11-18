import { defaultEditorialDeskEngine } from '@waims/db';
import { Coffee } from 'lucide-react';
import { getPanelAccess } from '../../../../components/panel/guard';
import { TicketCard } from '../shared';

/* My queue: the signed-in editor's open tickets, most urgent first. */
export const dynamic = 'force-dynamic';

export default async function MyQueue() {
  const access = await getPanelAccess();
  const tickets = defaultEditorialDeskEngine.getMyQueue(access.user.id)
    .sort((a, b) => (Date.parse(a.dueAt ?? '9999') - Date.parse(b.dueAt ?? '9999')));
  return (
    <>
      <div className="p-head"><div><h1>My queue</h1><p className="sub">Review requests assigned to you, most urgent first.</p></div></div>
      {tickets.length === 0 ? (
        <div className="p-card solid flex flex-col items-center gap-2 py-12 text-center">
          <Coffee size={26} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-ink">Nothing waiting for you</p>
          <p className="text-[13px] text-ink-2">New requests are assigned automatically when you are available.</p>
        </div>
      ) : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{tickets.map((t) => <TicketCard key={t.id} t={t} />)}</div>}
    </>
  );
}
