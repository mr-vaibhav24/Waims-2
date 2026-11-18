import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CalendarDays, Mic, PartyPopper } from 'lucide-react';
import { defaultPublicEventStore } from '@waims/db';
import { breadcrumbs, faqPage, JsonLd } from '../../../components/site/json-ld';
import { EventCard } from '../../../components/site/event-card';

/*
 * Events: upcoming published events from the events store as cards (Event JSON-LD on each detail
 * page); an honest empty state when there are none (no sample events).
 */
export const metadata: Metadata = {
  title: 'Book launches and events',
  description: 'Online and in-person book launches, author talks and team-book launch events on WAIMS.',
  alternates: { canonical: '/events' },
};

const FAQ = [
  { q: 'Can I host a launch for my book?', a: 'Yes. Every published book can have a launch event; team books launch together with all contributors.' },
  { q: 'Are events online?', a: 'Most launches run online with a video link; institutions can also host in-person launches.' },
];

export const dynamic = 'force-dynamic';

export default function EventsPage() {
  const events = defaultPublicEventStore.listPublicUpcoming();
  return (
    <>
      <section className="pub-sec !pt-10" aria-labelledby="ev-h">
        <span className="eyebrow">Events</span>
        <h1 id="ev-h" className="mt-2 text-[clamp(28px,3.8vw,44px)] font-bold tracking-tight text-ink">Book launches and author events</h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-2">Celebrate new books with readers, colleagues and the press. Launches are listed here as they are scheduled.</p>
      </section>
      <section className="pub-sec" aria-label="Upcoming events">
        {events.length > 0 ? <div className="grid gap-4 md:grid-cols-2">{events.map((ev) => <EventCard key={ev.id} ev={ev} />)}</div> : <div className="p-card glass flex flex-col items-center gap-2 py-12 text-center">
          <CalendarDays size={28} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
          <p className="text-[15px] font-semibold text-ink">No upcoming events right now</p>
          <p className="max-w-md text-[13.5px] text-ink-2">New launches appear here as soon as they are scheduled. Want to launch your book?</p>
          <Link href="/contact?topic=general" className="pub-btn prim mt-2">Plan a launch<ArrowRight size={18} aria-hidden="true" /></Link>
        </div>}
      </section>
      <section className="pub-sec" aria-labelledby="kinds">
        <h2 id="kinds">Kinds of events</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="p-card p-lift"><PartyPopper size={20} className="text-accent" aria-hidden="true" /><h3 className="mt-2 text-[15px] font-semibold text-ink">Book and team-book launches</h3><p className="mt-1 text-[13px] text-ink-2">Present the book, thank contributors and open sales on launch day.</p></div>
          <div className="p-card p-lift"><Mic size={20} className="text-accent" aria-hidden="true" /><h3 className="mt-2 text-[15px] font-semibold text-ink">Author talks and interviews</h3><p className="mt-1 text-[13px] text-ink-2">Conversations with authors, recorded for those who cannot attend live.</p></div>
        </div>
      </section>
      <JsonLd data={[faqPage(FAQ), breadcrumbs([['Home', '/'], ['Events', '/events']])]} />
    </>
  );
}
