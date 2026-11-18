'use client';

import * as React from 'react';
import Link from 'next/link';
import { useActionState } from 'react';
import { CalendarCheck2, CalendarX2 } from 'lucide-react';
import { bookAction, getSlotsAction, type BookState, type Slot } from '../../app/(site)/services/booking-actions';

/*
 * Booking picker: next 14 days grouped by day, times as chips (glass card, style-guide classes).
 * Honest states: loading, no times (contact fallback), signed out (sign-in link), booked.
 */
const dayKey = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' });
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });

export function BookingPicker({ next }: { next: string }) {
  const [data, setData] = React.useState<{ slots: Slot[]; signedIn: boolean } | null>(null);
  const [day, setDay] = React.useState<string>('');
  const [pick, setPick] = React.useState<Slot | null>(null);
  const [state, action, pending] = useActionState<BookState, FormData>(bookAction, { ok: false, message: '' });

  React.useEffect(() => { getSlotsAction().then((d) => { setData(d); setDay(d.slots[0] ? dayKey(d.slots[0].startUtc) : ''); }, () => setData({ slots: [], signedIn: false })); }, []);

  if (!data) return <div className="p-card glass h-48 animate-pulse" aria-busy="true" aria-label="Loading available times" />;
  if (state.ok) return (
    <div className="p-card glass flex flex-col items-center gap-2 py-10 text-center" role="status">
      <CalendarCheck2 size={28} className="text-ok" aria-hidden="true" />
      <p className="text-[15px] font-semibold text-ink">{state.message}</p>
      <Link href="/studio" className="p-btn mt-1">Go to my studio</Link>
    </div>
  );
  if (data.slots.length === 0) return (
    <div className="p-card glass flex flex-col items-center gap-2 py-10 text-center">
      <CalendarX2 size={26} className="text-ink-2" aria-hidden="true" />
      <p className="text-[14px] font-semibold text-ink">No open times in the next two weeks</p>
      <p className="max-w-sm text-[13px] text-ink-2">Send us a message and an editor will find a time with you.</p>
      <Link href="/contact?topic=consultation" className="p-btn primary mt-1">Ask for a session</Link>
    </div>
  );

  const days = [...new Set(data.slots.map((s) => dayKey(s.startUtc)))];
  const times = data.slots.filter((s) => dayKey(s.startUtc) === day);

  return (
    <form action={action} className="p-card glass grid gap-4">
      <div>
        <p className="mb-2 text-[13px] font-semibold text-ink">Pick a day</p>
        <div className="flex gap-2 overflow-x-auto pb-1" role="radiogroup" aria-label="Day">
          {days.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={d === day} onClick={() => { setDay(d); setPick(null); }}
              className={`whitespace-nowrap rounded-[10px] px-3 py-2 text-[13px] transition-all ${d === day ? 'bg-ink text-white shadow-sm' : 'bg-[var(--p-surface)] text-ink ring-1 ring-[var(--p-border)] hover:-translate-y-px hover:shadow-sm'}`}>{d}</button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-2 text-[13px] font-semibold text-ink">Pick a time <span className="font-normal text-ink-2">(India time)</span></p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Time">
          {times.map((s) => (
            <button key={s.startUtc} type="button" role="radio" aria-checked={pick?.startUtc === s.startUtc} onClick={() => setPick(s)}
              className={`rounded-[10px] px-2 py-2 text-[13px] tabular-nums transition-all ${pick?.startUtc === s.startUtc ? 'bg-accent text-white shadow-sm' : 'bg-[var(--p-surface)] text-ink ring-1 ring-[var(--p-border)] hover:-translate-y-px hover:shadow-sm'}`}>{timeOf(s.startUtc)}</button>
          ))}
        </div>
      </div>
      <input type="hidden" name="startUtc" value={pick?.startUtc ?? ''} />
      <div className="p-field"><label htmlFor="b-notes">What would you like to discuss? <span className="text-ink-2">(optional)</span></label>
        <textarea id="b-notes" name="notes" className="p-textarea" rows={3} maxLength={1000} /></div>
      <div className="flex flex-wrap items-center gap-3">
        {state.message && <p role="alert" className="text-[12.5px] text-danger">{state.message}{state.signIn && <> <Link className="text-accent underline" href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link></>}</p>}
        {!data.signedIn && !state.message && <p className="text-[12.5px] text-ink-2">You will be asked to sign in to confirm.</p>}
        <button type="submit" className="p-btn primary large ml-auto" disabled={!pick || pending}>{pending ? 'Booking…' : pick ? `Book ${timeOf(pick.startUtc)}` : 'Book'}</button>
      </div>
    </form>
  );
}
