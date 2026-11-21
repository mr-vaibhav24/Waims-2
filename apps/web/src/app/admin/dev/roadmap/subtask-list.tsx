'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { ShieldCheck } from 'lucide-react';
import { setQcVerified, setSubtaskDone } from './actions';

type Sub = { id: string; title: string; done: { at: string; by: string } | null };
const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/* Sub-task checkboxes (instant feedback, rolled back if saving fails) + QC verify toggle. */
export function SubtaskList({ ticketId, subs, qc, editable }: { ticketId: string; subs: Sub[]; qc: { at: string; by: string } | null; editable: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useOptimistic(subs, (cur, { id, done }: { id: string; done: boolean }) =>
    cur.map((s) => (s.id === id ? { ...s, done: done ? { at: new Date().toISOString(), by: 'owner' } : null } : s)));
  const [qcView, setQcView] = useOptimistic(qc, (_c, on: boolean) => (on ? { at: new Date().toISOString(), by: 'claude' } : null));
  const allDone = view.every((s) => s.done);

  const toggle = (id: string, done: boolean) => start(async () => {
    setError(null);
    setView({ id, done });
    const r = await setSubtaskDone(id, done);
    if (!r.ok) setError(r.error ?? 'Could not save.');
  });
  const toggleQc = (on: boolean) => start(async () => {
    setError(null);
    setQcView(on);
    const r = await setQcVerified(ticketId, on);
    if (!r.ok) setError(r.error ?? 'Could not save.');
  });

  return (
    <div className="grid gap-2">
      <ul className="m-0 grid list-none gap-0.5 p-0">
        {view.map((s) => (
          <li key={s.id}>
            <label className={`rm-sub${editable ? '' : ' ro'}`}>
              <input type="checkbox" className="p-check" checked={!!s.done} disabled={!editable || pending} onChange={(e) => toggle(s.id, e.target.checked)} />
              <span className={`flex-1 ${s.done ? 'text-ink-2 line-through decoration-ink/30' : ''}`}>{s.title}</span>
              {s.done && <span className="text-[12px] text-ink-2">{s.done.by} · {fmt(s.done.at)}</span>}
            </label>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        {qcView
          ? <span className="flex items-center gap-1.5 text-[12.5px] text-[var(--st-done)]"><ShieldCheck size={14} aria-hidden="true" />QC verified by {qcView.by} on {fmt(qcView.at)}</span>
          : <span className="text-[12.5px] text-ink-2">QC not verified yet.</span>}
        {editable && (qcView
          ? <button type="button" className="p-btn" disabled={pending} onClick={() => toggleQc(false)}>Remove QC</button>
          : <button type="button" className="p-btn" disabled={pending || !allDone} title={allDone ? undefined : 'Finish every sub-task first'} onClick={() => toggleQc(true)}><ShieldCheck size={14} aria-hidden="true" />Mark QC verified</button>)}
        {pending && <span className="text-[12px] text-ink-2" role="status">Saving…</span>}
        {error && <span className="text-[12.5px] text-[#B91C1C]" role="alert">{error}</span>}
      </div>
      {!editable && <p className="text-[12px] text-ink-2">Read-only on the live site until GitHub sync is connected.</p>}
    </div>
  );
}
