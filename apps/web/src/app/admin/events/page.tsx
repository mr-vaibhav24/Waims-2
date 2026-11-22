import Link from 'next/link';
import { defaultPublicEventStore, ensureFullDemoSeeded } from '@waims/db';
import { CalendarPlus, CalendarRange, MapPin, Video } from 'lucide-react';
import { getPanelAccess } from '../../../components/panel/guard';

/* Events list for staff: drafts, live and closed; one primary action (New event). */
export const dynamic = 'force-dynamic';
const TONE: Record<string, [string, string]> = { draft: ['', 'Draft'], published: ['ok', 'Live'], closed: ['warn', 'Closed'] };

export default async function AdminEvents() {
  await ensureFullDemoSeeded();
  await getPanelAccess();
  const events = defaultPublicEventStore.listAllForStaff().sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const fmt = (iso: string, tz: string) => new Date(iso).toLocaleString('en-IN', { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  return (
    <>
      <div className="p-head">
        <div><h1>Events</h1><p className="sub">Launches, webinars and award nights. Drafts stay private until you publish.</p></div>
        <Link href="/admin/events/new" className="p-btn primary"><CalendarPlus size={16} strokeWidth={1.75} aria-hidden="true" />New event</Link>
      </div>
      {events.length === 0 ? (
        <div className="p-card glass flex flex-col items-center gap-2 py-14 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent"><CalendarRange size={22} strokeWidth={1.75} aria-hidden="true" /></span>
          <p className="text-[15px] font-semibold text-ink">No events yet</p>
          <p className="max-w-sm text-[13px] text-ink-2">Create a book launch, a webinar or an award night. It appears on the public Events page once published.</p>
          <Link href="/admin/events/new" className="p-btn primary mt-1">Create the first event</Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {events.map((e) => {
            const [tone, label] = TONE[e.status] ?? ['', e.status];
            return (
              <Link key={e.id} href={`/admin/events/${e.slug}`} className="p-card glass p-lift grid content-start gap-2 text-inherit no-underline">
                <div className="flex items-center gap-2"><span className={`p-badge ${tone}`}>{label}</span><span className="ml-auto inline-flex items-center gap-1 text-[12px] capitalize text-ink-2">{e.format === 'in_person' ? <MapPin size={13} aria-hidden="true" /> : <Video size={13} aria-hidden="true" />}{e.format.replace('_', ' ')}</span></div>
                <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink">{e.title}</h3>
                <p className="line-clamp-2 text-[13px] text-ink-2">{e.summary}</p>
                <p className="mt-1 text-[12.5px] font-medium text-ink">{fmt(e.startsAt, e.timezone)}</p>
                {(e.categories?.length ?? 0) > 0 && <p className="text-[12px] text-ink-2">{e.categories.length} award categor{e.categories.length === 1 ? 'y' : 'ies'}</p>}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
