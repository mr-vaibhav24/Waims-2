import Link from 'next/link';
import { BookOpen, Headphones } from 'lucide-react';
import type { CatalogItem } from '../../lib/catalog';
import type { Messages } from '../../i18n/messages';

/** Shared public book tile (catalogue, profiles, home). Style-guide classes only. */
export function BookCard({ item, t }: { item: CatalogItem; t: Messages }) {
  const c = t.catalog;
  const statusLabel = { published: c.statusPublished, accepting_chapters: c.statusOpen, pre_launch: c.statusPre }[item.status];
  const tone = { published: 'ok', accepting_chapters: 'brand', pre_launch: 'info' }[item.status];
  const pct = item.capacityPages && item.currentPages != null ? Math.min(100, Math.round((item.currentPages / item.capacityPages) * 100)) : null;
  return (
    <Link href={`/books/${encodeURIComponent(item.slug)}`} className="p-card p-lift flex h-full flex-col gap-2 !p-3 text-inherit no-underline">
      {item.coverUrl ? (
        <img src={item.coverUrl} alt="" className="aspect-[3/4] w-full rounded-[10px] object-cover" loading="lazy" />
      ) : (
        <div className="relative grid aspect-[3/4] w-full place-items-end overflow-hidden rounded-[10px] p-3 text-white" style={{ background: 'var(--grad-fresh)' }} aria-hidden="true">
          <span className="absolute inset-y-0 left-0 w-2 bg-black/20" />
          <span className="line-clamp-4 text-[13px] font-semibold leading-snug">{item.title}</span>
        </div>
      )}
      <div className="flex flex-wrap gap-1">
        <span className={`p-badge ${tone}`}>{statusLabel}</span>
        {item.qrate && <span className="p-badge brand">Qrate {item.qrate.overallGrade}</span>}
        {item.hasAudio && (
          <span className="p-badge info inline-flex items-center gap-1">
            <Headphones size={11} aria-hidden="true" />
            Audio
          </span>
        )}
        {item.isSample && <span className="p-badge warn">Sample</span>}
      </div>
      <h3 className="line-clamp-2 text-[14px] font-semibold leading-snug text-ink">{item.title}</h3>
      {item.authors.length > 0 && <p className="line-clamp-1 text-[12.5px] text-ink-2">{c.by} {item.authors.map((a) => a.name).join(', ')}</p>}
      {item.status === 'accepting_chapters' && pct != null && item.capacityPages && (
        <div className="mt-auto pt-1">
          <div className="p-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${pct}%`}><i style={{ width: `${pct}%` }} /></div>
          <p className="mt-1 text-[11.5px] text-ink-2">{item.capacityPages - (item.currentPages ?? 0)} {c.pagesLeft}</p>
        </div>
      )}
    </Link>
  );
}

/** Honest "not live yet" / empty state card. */
export function NoticeCard({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="p-card solid flex flex-col items-center gap-2 py-14 text-center">
      <BookOpen size={28} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
      <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
      <p className="max-w-sm text-[13px] text-ink-2">{text}</p>
      {children}
    </div>
  );
}
