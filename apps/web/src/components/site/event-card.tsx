import Link from 'next/link';
import { CalendarDays, MapPin, Video } from 'lucide-react';
import type { PublicEventRecord } from '@waims/types';

/** Event card: date tile, title, format, place; lift on hover (style guide). */
export function EventCard({ ev }: { ev: PublicEventRecord }) {
  const d = new Date(ev.startsAt);
  const tz = ev.timezone || 'Asia/Kolkata';
  const month = d.toLocaleDateString('en-IN', { month: 'short', timeZone: tz });
  const dayNum = d.toLocaleDateString('en-IN', { day: 'numeric', timeZone: tz });
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: tz });
  const FormatIcon = ev.format === 'in_person' ? MapPin : Video;
  return (
    <Link href={`/events/${ev.slug}`} className="p-card p-lift flex gap-4 text-inherit no-underline">
      <span className="grid h-16 w-14 flex-none place-content-center rounded-[12px] bg-accent-soft text-center text-accent">
        <span className="text-[11px] font-semibold uppercase">{month}</span><span className="text-[22px] font-bold leading-none">{dayNum}</span>
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold text-ink">{ev.title}</span>
        <span className="mt-0.5 line-clamp-2 block text-[13px] text-ink-2">{ev.summary}</span>
        <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-ink-2">
          <span className="inline-flex items-center gap-1"><CalendarDays size={13} aria-hidden="true" />{time} IST</span>
          <span className="inline-flex items-center gap-1 capitalize"><FormatIcon size={13} aria-hidden="true" />{ev.format.replace('_', ' ')}{ev.locationName ? ` · ${ev.locationName}` : ''}</span>
        </span>
      </span>
    </Link>
  );
}
