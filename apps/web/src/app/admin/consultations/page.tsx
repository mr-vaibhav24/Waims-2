import { DEFAULT_CONSULTATION_HOST_ID, defaultConsultationBookingStore } from '@waims/db';
import { CalendarClock, CalendarX2 } from 'lucide-react';
import { getPanelAccess } from '../../../components/panel/guard';
import { AvailabilityForm, CancelBooking } from './forms';

/* Staff: when people can book a consultation, and who has booked. Changes are live on /services. */
export const dynamic = 'force-dynamic';

export default async function Consultations() {
  await getPanelAccess();
  const rule = defaultConsultationBookingStore.getHostAvailability(DEFAULT_CONSULTATION_HOST_ID);
  const tz = rule?.timezone ?? 'Asia/Kolkata';
  const today = new Date();
  const to = new Date(today.getTime() + 13 * 86_400_000);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  let slots: { startUtc: string }[] = [];
  try {
    slots = defaultConsultationBookingStore.getAvailableSlots({ hostId: DEFAULT_CONSULTATION_HOST_ID, fromDate: iso(today), toDate: iso(to), timezone: tz });
  } catch { slots = []; }
  const byDay = new Map<string, string[]>();
  for (const s of slots) {
    const d = new Date(s.startUtc);
    const day = d.toLocaleDateString('en-IN', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' });
    byDay.set(day, [...(byDay.get(day) ?? []), d.toLocaleTimeString('en-IN', { timeZone: tz, hour: 'numeric', minute: '2-digit' })]);
  }
  const upcoming = defaultConsultationBookingStore.listForUser('staff', true)
    .filter((b) => b.hostId === DEFAULT_CONSULTATION_HOST_ID && Date.parse(b.endUtc) > Date.now())
    .sort((a, b) => a.startUtc.localeCompare(b.startUtc));
  const fmt = (s: string) => new Date(s).toLocaleString('en-IN', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const initials = (n: string) => n.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();

  return (
    <>
      <div className="p-head"><div><h1>Consultations</h1><p className="sub">Set when people can book a call with the WAIMS team. Changes go live on the Consultation page right away.</p></div></div>
      <div className="p-layout">
        <div className="main">
          <section className="p-card solid">
            <div className="p-card-title"><h3>Weekly hours</h3><span className="text-[12px] text-ink-2">{tz}</span></div>
            {rule && <AvailabilityForm rule={rule} />}
          </section>
          <section className="p-card solid">
            <div className="p-card-title"><h3>Upcoming bookings</h3><span className="p-badge">{upcoming.filter((b) => b.status !== 'cancelled').length}</span></div>
            {upcoming.length === 0 ? (
              <p className="flex items-center gap-2 py-4 text-[13px] text-ink-2"><CalendarX2 size={16} aria-hidden="true" />No bookings yet.</p>
            ) : (
              <ul className="divide-y divide-[var(--p-border)]">
                {upcoming.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center gap-3 py-2.5">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-accent-soft text-[12px] font-semibold text-accent">{initials(b.guestName)}</span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[13.5px] text-ink">{b.guestName}</b>
                      <span className="text-[12px] capitalize text-ink-2">{b.type.replace(/_/g, ' ')} · {fmt(b.startUtc)}</span>
                    </span>
                    {b.status === 'cancelled' ? <span className="p-badge">Cancelled</span> : <><span className="p-badge ok">Confirmed</span><CancelBooking id={b.id} /></>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <aside className="aside">
          <section className="p-card glass">
            <div className="p-card-title"><h3><CalendarClock size={16} strokeWidth={1.75} aria-hidden="true" />Next 14 days</h3><span className="text-[12px] text-ink-2">{slots.length} open</span></div>
            {byDay.size === 0 ? <p className="text-[13px] text-ink-2">No open times. Open at least one day.</p> : (
              <ul className="grid max-h-[520px] gap-2.5 overflow-y-auto pr-1">
                {[...byDay].map(([day, times]) => (
                  <li key={day}>
                    <p className="mb-1 text-[12px] font-semibold text-ink">{day}</p>
                    <div className="flex flex-wrap gap-1">
                      {times.slice(0, 10).map((t) => <span key={t} className="rounded-[6px] bg-accent-soft px-1.5 py-0.5 text-[11.5px] font-medium text-accent">{t}</span>)}
                      {times.length > 10 && <span className="text-[11.5px] text-ink-2">+{times.length - 10}</span>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
