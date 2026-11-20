'use client';
import { Dropdown } from '@waims/ui';

import * as React from 'react';
import { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import type { HostAvailabilityRule } from '@waims/types';
import { Plus, X } from 'lucide-react';
import { cancelBookingAction, saveAvailabilityAction, type AvState } from './actions';

const init: AvState = { ok: false, message: '' };
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TZ = ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'America/New_York', 'UTC'];
const fmtDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function AvailabilityForm({ rule }: { rule: HostAvailabilityRule }) {
  const [s, action, pending] = useActionState(saveAvailabilityAction, init);
  const router = useRouter();
  React.useEffect(() => { if (s.ok) router.refresh(); }, [s, router]);
  const byDay = new Map(rule.windows.map((w) => [w.dayOfWeek, w]));
  const [on, setOn] = React.useState<boolean[]>(DAYS.map((_, d) => byDay.has(d)));
  const [off, setOff] = React.useState<string[]>(rule.blackoutDates);
  const [newOff, setNewOff] = React.useState('');

  return (
    <form action={action} className="grid gap-4">
      <ul className="grid gap-1.5">
        {DAYS.map((name, d) => (
          <li key={d} className={`grid grid-cols-[120px_1fr] items-center gap-3 rounded-[10px] px-2 py-1.5 transition-colors ${on[d] ? 'bg-[var(--p-surface-2)]' : ''}`}>
            <label className="flex cursor-pointer items-center gap-2 text-[13.5px] font-medium text-ink">
              <input type="checkbox" name={`on-${d}`} checked={on[d]} onChange={(e) => setOn(on.map((v, i) => (i === d ? e.target.checked : v)))} className="h-4 w-4 accent-[var(--p-accent)]" />
              {name}
            </label>
            {on[d] ? (
              <span className="flex items-center gap-2 text-[13px] text-ink-2">
                <input type="time" name={`start-${d}`} defaultValue={byDay.get(d)?.startTime ?? '10:00'} className="p-input !h-9 w-[120px]" aria-label={`${name} start`} />
                <span>to</span>
                <input type="time" name={`end-${d}`} defaultValue={byDay.get(d)?.endTime ?? '18:00'} className="p-input !h-9 w-[120px]" aria-label={`${name} end`} />
              </span>
            ) : <span className="text-[13px] text-ink-2">Closed</span>}
          </li>
        ))}
      </ul>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="p-field"><span className="text-[12px] text-ink-2">Call length</span>
          <Dropdown name="slot" aria-label="Session length" defaultValue={String(rule.slotDurationMinutes)} options={[15, 20, 30, 45, 60, 90].map((m) => ({ value: String(m), label: `${m} minutes` }))} />
        </label>
        <label className="p-field"><span className="text-[12px] text-ink-2">Break between calls</span>
          <Dropdown name="buffer" aria-label="Gap between sessions" defaultValue={String(rule.bufferMinutes)} options={[0, 5, 10, 15, 30].map((m) => ({ value: String(m), label: m ? `${m} minutes` : 'None' }))} />
        </label>
        <label className="p-field"><span className="text-[12px] text-ink-2">Time zone</span>
          <Dropdown name="timezone" aria-label="Timezone" defaultValue={rule.timezone} options={[...new Set([rule.timezone, ...TZ])].map((t) => ({ value: t, label: t }))} />
        </label>
      </div>

      <div className="grid gap-2">
        <span className="text-[12px] text-ink-2">Days off (holidays, leave)</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {off.map((d) => (
            <span key={d} className="inline-flex items-center gap-1 rounded-full bg-[var(--p-surface-2)] py-0.5 pl-2.5 pr-1 text-[12px] text-ink">
              {fmtDay(d)}
              <button type="button" aria-label={`Remove ${fmtDay(d)}`} className="grid h-5 w-5 place-items-center rounded-full hover:bg-[var(--p-hover)]" onClick={() => setOff(off.filter((x) => x !== d))}><X size={12} /></button>
            </span>
          ))}
          <input type="date" value={newOff} onChange={(e) => setNewOff(e.target.value)} className="p-input !h-8 w-[160px]" aria-label="Add a day off" />
          <button type="button" className="p-btn slim" disabled={!newOff || off.includes(newOff)} onClick={() => { setOff([...off, newOff].sort()); setNewOff(''); }}><Plus size={13} aria-hidden="true" />Add</button>
        </div>
        <input type="hidden" name="blackout" value={off.join(',')} />
      </div>

      <div className="flex items-center gap-3">
        {s.message && <p role="status" className={`text-[12.5px] ${s.ok ? 'text-ok' : 'text-danger'}`}>{s.message}</p>}
        <button className="p-btn primary ml-auto" disabled={pending}>{pending ? 'Saving…' : 'Save hours'}</button>
      </div>
    </form>
  );
}

export function CancelBooking({ id }: { id: string }) {
  const [s, action, pending] = useActionState(cancelBookingAction, init);
  const router = useRouter();
  React.useEffect(() => { if (s.ok) router.refresh(); }, [s, router]);
  return (
    <form action={action} onSubmit={(e) => { if (!window.confirm('Cancel this booking? The guest will need to book again.')) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button className="p-btn plain slim" disabled={pending}>Cancel</button>
    </form>
  );
}
