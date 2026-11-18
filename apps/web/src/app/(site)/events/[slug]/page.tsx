import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { defaultPublicEventStore } from '@waims/db';
import { ArrowRight, CalendarDays, MapPin, Video } from 'lucide-react';
import { breadcrumbs, JsonLd, SITE_URL } from '../../../../components/site/json-ld';

/* Event detail: published events only; Event structured data for search and answer engines. */
export const dynamic = 'force-dynamic';

const load = (slug: string) => (/^[a-z0-9-]{1,120}$/i.test(slug) ? defaultPublicEventStore.getBySlug(slug, false) : null);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const ev = load((await params).slug);
  if (!ev) return { title: 'Event not found' };
  return { title: ev.title, description: ev.summary.slice(0, 158), alternates: { canonical: `/events/${ev.slug}` }, openGraph: { title: ev.title, description: ev.summary, type: 'website' } };
}

const safeUrl = (u: string | null) => (u && /^https:\/\//i.test(u) ? u : null);

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const ev = load((await params).slug);
  if (!ev) notFound();
  const tz = ev.timezone || 'Asia/Kolkata';
  const fmt = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const register = safeUrl(ev.registrationUrl);
  const online = ev.format !== 'in_person';
  const attendance = { online: 'https://schema.org/OnlineEventAttendanceMode', in_person: 'https://schema.org/OfflineEventAttendanceMode', hybrid: 'https://schema.org/MixedEventAttendanceMode' }[ev.format];

  return (
    <section className="pub-sec !pt-8" aria-labelledby="ev-title">
      <nav aria-label="Breadcrumb" className="mb-3 text-[12.5px] text-ink-2"><Link href="/" className="hover:text-ink">Home</Link> / <Link href="/events" className="hover:text-ink">Events</Link> / <span className="text-ink">{ev.title}</span></nav>
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <span className="eyebrow capitalize">{ev.format.replace('_', ' ')} event</span>
          <h1 id="ev-title" className="mt-2 text-[clamp(26px,3.4vw,40px)] font-bold tracking-tight text-ink">{ev.title}</h1>
          <p className="mt-3 text-[16px] leading-relaxed text-ink-2">{ev.summary}</p>
          <div className="mt-6 whitespace-pre-line text-[15px] leading-relaxed text-ink">{ev.description}</div>
        </div>
        <aside className="p-card glass grid content-start gap-3">
          <p className="flex gap-2 text-[14px] text-ink"><CalendarDays size={18} className="mt-0.5 flex-none text-accent" aria-hidden="true" /><span>{fmt(ev.startsAt)}<br /><span className="text-ink-2">until {fmt(ev.endsAt)}</span></span></p>
          <p className="flex gap-2 text-[14px] text-ink">{online ? <Video size={18} className="mt-0.5 flex-none text-accent" aria-hidden="true" /> : <MapPin size={18} className="mt-0.5 flex-none text-accent" aria-hidden="true" />}<span>{ev.locationName ?? (online ? 'Online (link after registering)' : 'Venue to be announced')}</span></p>
          <p className="text-[13px] text-ink-2">Organised by {ev.organizerName}</p>
          {register
            ? <a href={register} target="_blank" rel="noopener noreferrer" className="pub-btn prim justify-center">Register<ArrowRight size={18} aria-hidden="true" /></a>
            : <Link href="/contact?topic=general" className="p-btn">Ask about this event</Link>}
        </aside>
      </div>
      <JsonLd data={[
        {
          '@context': 'https://schema.org', '@type': 'Event', name: ev.title, description: ev.summary, startDate: ev.startsAt, endDate: ev.endsAt,
          eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: attendance,
          location: online ? { '@type': 'VirtualLocation', url: `${SITE_URL}/events/${ev.slug}` } : { '@type': 'Place', name: ev.locationName ?? 'To be announced' },
          organizer: { '@type': 'Organization', name: ev.organizerName, url: SITE_URL }, url: `${SITE_URL}/events/${ev.slug}`,
        },
        breadcrumbs([['Home', '/'], ['Events', '/events'], [ev.title, `/events/${ev.slug}`]]),
      ]} />
    </section>
  );
}
