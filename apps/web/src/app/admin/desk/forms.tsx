'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import { Dropdown } from '@waims/ui';
import { RefreshCw, X } from 'lucide-react';
import { decisionAction, issueCertificateAction, reassignAction, revokeCertificateAction, slaSweepAction, type DeskState } from './actions';

const init: DeskState = { ok: false, message: '' };
const Status = ({ s }: { s: DeskState }) => (s.message ? <p role="status" className={`text-[12.5px] ${s.ok ? 'text-ok' : 'text-danger'}`}>{s.message}</p> : null);

export function SweepButton() {
  const [s, action, pending] = useActionState(slaSweepAction, init);
  return (
    <form action={action} className="flex items-center gap-2">
      <button type="submit" className="p-btn" disabled={pending} title="Check deadlines now: reminders, overdue alerts, auto-move after 1 working day"><RefreshCw size={15} className={pending ? 'animate-spin' : ''} aria-hidden="true" />Check deadlines</button>
      <Status s={s} />
    </form>
  );
}

/** Reassign dialog (used by the ticket page menu and by drag-and-drop on the workload view). */
export function ReassignDialog({ ticketId, title, editors, defaultTo, onClose }: { ticketId: string; title: string; editors: { value: string; label: string }[]; defaultTo?: string; onClose?: () => void }) {
  const [s, action, pending] = useActionState(reassignAction, init);
  const router = useRouter();
  React.useEffect(() => { if (s.ok) { router.refresh(); const t = setTimeout(() => onClose?.(), 900); return () => clearTimeout(t); } }, [s, router, onClose]);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="ticketId" value={ticketId} />
      <p className="text-[13px] text-ink-2">Move <b className="text-ink">{title}</b> to another editor. The reason is saved in the ticket history.</p>
      <div className="p-field"><label htmlFor={`ra-to-${ticketId}`}>New editor</label><Dropdown id={`ra-to-${ticketId}`} name="toEditorId" defaultValue={defaultTo} placeholder="Choose" options={editors} /></div>
      <div className="p-field"><label htmlFor={`ra-why-${ticketId}`}>Reason</label><input id={`ra-why-${ticketId}`} name="reason" className="p-input" required minLength={3} maxLength={500} placeholder="e.g. Ram is busy this week" autoFocus /></div>
      <label className="p-check"><input type="checkbox" name="blockAutoMove" /> <span>Keep it with this editor even if it goes overdue</span></label>
      <div className="flex items-center gap-3"><Status s={s} />
        {onClose && <button type="button" className="p-btn plain ml-auto" onClick={onClose}>Cancel</button>}
        <button type="submit" className={`p-btn primary ${onClose ? '' : 'ml-auto'}`} disabled={pending}>{pending ? 'Moving…' : 'Reassign'}</button>
      </div>
    </form>
  );
}

export function DecisionForm({ ticketId, stage }: { ticketId: string; stage: string }) {
  const [s, action, pending] = useActionState(decisionAction, init);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="ticketId" value={ticketId} />
      <div className="p-field"><label htmlFor="dc-d">Decision ({stage === 'senior_review' ? 'senior review' : 'junior review'})</label>
        <Dropdown id="dc-d" name="decision" defaultValue="approve" options={[{ value: 'approve', label: stage === 'junior_review' ? 'Approve (moves on if a senior review is needed)' : 'Approve' }, { value: 'request_changes', label: 'Request changes' }, { value: 'reject', label: 'Reject' }]} />
      </div>
      <div className="p-field"><label htmlFor="dc-n">Note to the author <span className="text-ink-2">(optional)</span></label><textarea id="dc-n" name="note" className="p-textarea" rows={3} maxLength={2000} /></div>
      <div className="flex items-center gap-3"><Status s={s} /><button type="submit" className="p-btn primary ml-auto" disabled={pending}>{pending ? 'Saving…' : 'Record decision'}</button></div>
    </form>
  );
}

/** Workload lanes with drag-and-drop between editors (keyboard: open the ticket and use Reassign). */
export function WorkloadLanes({ lanes, editors }: { lanes: { id: string; name: string; tier: string; status: string; pct: number; load: string; overdue: number; tickets: { id: string; number: string; title: string; overdue: boolean }[] }[]; editors: { value: string; label: string }[] }) {
  const [drag, setDrag] = React.useState<{ id: string; title: string; from: string } | null>(null);
  const [over, setOver] = React.useState<string | null>(null);
  const [dialog, setDialog] = React.useState<{ id: string; title: string; to: string } | null>(null);

  return (
    <>
      <div className="grid gap-3 md:grid-cols-[repeat(2,minmax(0,1fr))] xl:grid-cols-[repeat(3,minmax(0,1fr))]">
        {lanes.map((l) => (
          <section key={l.id} aria-label={`${l.name} queue`}
            onDragOver={(e) => { if (drag && drag.from !== l.id) { e.preventDefault(); setOver(l.id); } }}
            onDragLeave={() => setOver((o) => (o === l.id ? null : o))}
            onDrop={(e) => { e.preventDefault(); setOver(null); if (drag && drag.from !== l.id) setDialog({ id: drag.id, title: drag.title, to: l.id }); setDrag(null); }}
            className={`p-card solid grid min-w-0 content-start gap-2 transition-all ${over === l.id ? 'ring-2 ring-[var(--p-accent)] -translate-y-0.5 shadow-md' : ''}`}>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <b className="min-w-0 truncate text-[14px] text-ink">{l.name}</b>
              <span className={`p-badge ${l.tier === 'senior' ? 'brand' : 'info'}`}>{l.tier === 'senior' ? 'Senior' : 'Junior'}</span>
              {l.status !== 'available' && <span className="p-badge warn capitalize">{l.status.replace('_', ' ')}</span>}
              {l.overdue > 0 && <span className="p-badge danger ml-auto">{l.overdue} overdue</span>}
            </div>
            <div className="p-bar" role="progressbar" aria-label={`${l.name} load`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={l.pct}><i style={{ width: `${Math.min(100, l.pct)}%` }} /></div>
            <p className="text-[12px] tabular-nums text-ink-2">{l.load}</p>
            {l.tickets.length === 0 ? <p className="rounded-[10px] border border-dashed border-[var(--p-border)] p-3 text-center text-[12.5px] text-ink-2">No open tickets{drag ? ' · drop here' : ''}</p> : (
              <ul className="grid min-w-0 gap-1.5">
                {l.tickets.map((t) => (
                  <li key={t.id} draggable onDragStart={() => setDrag({ id: t.id, title: t.title, from: l.id })} onDragEnd={() => { setDrag(null); setOver(null); }}
                    className={`flex min-w-0 cursor-grab items-center gap-2 rounded-[10px] border border-[var(--p-border)] bg-[var(--p-surface)] px-2.5 py-2 text-[13px] transition-shadow hover:shadow-sm active:cursor-grabbing ${t.overdue ? 'border-[var(--p-danger,#B91C1C)]/50' : ''}`}>
                    <span className="flex-none font-mono text-[11px] text-ink-2">{t.number}</span>
                    <a href={`/admin/desk/${t.id}`} className="min-w-0 flex-1 truncate font-medium text-ink hover:text-accent">{t.title}</a>
                    {t.overdue && <span className="p-badge danger !h-5 !text-[11px]">Overdue</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
      {dialog && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-label="Reassign ticket" onKeyDown={(e) => e.key === 'Escape' && setDialog(null)}>
          <div className="p-card glass w-full max-w-md">
            <div className="p-card-title"><h3>Reassign</h3><button type="button" className="p-btn plain slim" onClick={() => setDialog(null)} aria-label="Close"><X size={15} /></button></div>
            <ReassignDialog ticketId={dialog.id} title={dialog.title} editors={editors} defaultTo={dialog.to} onClose={() => setDialog(null)} />
          </div>
        </div>
      )}
    </>
  );
}

/** Certificate box on the ticket page: issue (approved, none yet) or revoke with a public reason. */
export function CertificateAdmin({ ticketId, regNo, status }: { ticketId: string; regNo: string | null; status: 'active' | 'revoked' | null }) {
  const [si, issue, pi] = useActionState(issueCertificateAction, init);
  const [sr, revoke, pr] = useActionState(revokeCertificateAction, init);
  const [open, setOpen] = React.useState(false);
  if (!regNo) return (
    <form action={issue} className="grid gap-2">
      <input type="hidden" name="ticketId" value={ticketId} />
      <p className="text-[12.5px] text-ink-2">No certificate yet.</p>
      <button className="p-btn primary w-full justify-center" disabled={pi}>{pi ? 'Issuing…' : 'Issue certificate'}</button>
      <Status s={si} />
    </form>
  );
  return (
    <div className="grid gap-2">
      <div className="flex items-center gap-2"><span className={`p-badge ${status === 'active' ? 'ok' : 'danger'}`}>{status === 'active' ? 'Valid' : 'Revoked'}</span><span className="truncate font-mono text-[12px] text-ink-2">{regNo}</span></div>
      <a href={`/verify/acceptance/${regNo}`} target="_blank" rel="noopener noreferrer" className="p-btn w-full justify-center">Open verify page</a>
      {status === 'active' && (!open ? <button type="button" className="p-btn plain w-full justify-center text-danger" onClick={() => setOpen(true)}>Revoke…</button> : (
        <form action={revoke} className="grid gap-2">
          <input type="hidden" name="regNo" value={regNo} /><input type="hidden" name="ticketId" value={ticketId} />
          <label className="p-field"><span className="text-[12px] text-ink-2">Reason (shown publicly)</span><input name="reason" className="p-input" required minLength={5} maxLength={300} autoFocus placeholder="e.g. Plagiarism found after acceptance" /></label>
          <div className="flex gap-2"><button type="button" className="p-btn plain" onClick={() => setOpen(false)}>Cancel</button><button className="p-btn primary ml-auto" disabled={pr}>{pr ? 'Revoking…' : 'Revoke certificate'}</button></div>
        </form>
      ))}
      <Status s={sr} />
    </div>
  );
}
