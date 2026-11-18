import Link from 'next/link';
import { Dropdown } from '@waims/ui';
import { BookOpen, Search, SlidersHorizontal } from 'lucide-react';
import { getMessages } from '../../../i18n/server';
import { catalogQuery, fetchCatalog, type CatalogItem } from '../../../lib/catalog';

/*
 * P1-T07 Catalogue (PLP). Style-guide classes only. Filters are a plain GET form (works without JS,
 * shareable URLs). Data from GET /api/catalog; honest states when not connected or empty.
 */
type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

function Cover({ item }: { item: CatalogItem }) {
  if (item.coverUrl) {
    return <img src={item.coverUrl} alt="" className="aspect-[3/4] w-full rounded-[10px] object-cover" loading="lazy" />;
  }
  return (
    <div className="relative grid aspect-[3/4] w-full place-items-end overflow-hidden rounded-[10px] p-3 text-left text-white" style={{ background: 'var(--grad-fresh)' }} aria-hidden="true">
      <span className="absolute inset-y-0 left-0 w-2 bg-black/20" />
      <span className="line-clamp-4 text-[13px] font-semibold leading-snug">{item.title}</span>
    </div>
  );
}

export default async function CatalogPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { t } = await getMessages();
  const c = t.catalog;
  const query = catalogQuery(sp);
  const { connected, data } = await fetchCatalog(query);

  const statusLabel: Record<CatalogItem['status'], string> = {
    published: c.statusPublished, accepting_chapters: c.statusOpen, pre_launch: c.statusPre,
  };
  const statusTone: Record<CatalogItem['status'], string> = { published: 'ok', accepting_chapters: 'brand', pre_launch: 'info' };
  const pageHref = (p: number) => { const q = new URLSearchParams(query); q.delete('limit'); q.set('page', String(p)); return `/books?${q.toString()}`; };

  // Style-guide glass dropdown (same as panel.js on the style guide); a hidden input submits the value.
  const select = (name: string, label: string, options: [string, string][]) => (
    <div className="p-field">
      <label htmlFor={`f-${name}`}>{label}</label>
      <Dropdown id={`f-${name}`} name={name} defaultValue={one(sp[name]) || options[0]![0]} options={options.map(([value, l]) => ({ value, label: l }))} />
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-6">
        <h1 className="text-[28px] font-bold tracking-tight text-ink">{c.title}</h1>
        <p className="mt-1 max-w-2xl text-[15px] text-ink-2">{c.lead}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        {/* Filters */}
        <aside aria-label={c.filters}>
          <form method="get" action="/books" className="p-card solid grid gap-4 lg:sticky lg:top-20">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-ink"><SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />{c.filters}</div>
            <div className="p-affix">
              <Search size={16} strokeWidth={1.75} className="wi" aria-hidden="true" />
              <input name="q" type="search" defaultValue={one(sp.q)} placeholder={c.search} aria-label={c.search} maxLength={200} />
            </div>
            {select('type', c.type, [['', c.typeAll], ['book', c.typeBook], ['article', c.typeArticle], ['white_paper', c.typeWhite]])}
            {select('status', c.status, [['', c.statusAll], ['published', c.statusPublished], ['accepting_chapters', c.statusOpen], ['pre_launch', c.statusPre]])}
            {select('language', c.language, [['', c.langAll], ['en', c.langEn], ['hi', c.langHi], ['bilingual', c.langBi]])}
            {data && data.filters.streams.length > 0 && select('stream', c.stream, [['', c.streamAll], ...data.filters.streams.map((s) => [s, s] as [string, string])])}
            {select('sort', c.sort, [['newest', c.sortNew], ['oldest', c.sortOld], ['title_asc', c.sortAz], ['title_desc', c.sortZa], ['qrate_desc', c.sortQrate]])}
            <div className="flex gap-2">
              <button type="submit" className="p-btn primary flex-1">{c.apply}</button>
              <Link href="/books" className="p-btn">{c.reset}</Link>
            </div>
          </form>
        </aside>

        {/* Results */}
        <section aria-live="polite">
          {data?.sampleDataActive && <p className="mb-4 rounded-[10px] bg-warn-bg px-3 py-2 text-[12.5px] text-warn">{c.sampleBanner}</p>}

          {!data ? (
            <div className="p-card solid flex flex-col items-center gap-2 py-14 text-center">
              <BookOpen size={28} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
              <h2 className="text-[15px] font-semibold text-ink">{connected ? c.emptyTitle : c.notConnectedTitle}</h2>
              <p className="max-w-sm text-[13px] text-ink-2">{connected ? c.emptyText : c.notConnectedText}</p>
            </div>
          ) : data.items.length === 0 ? (
            <div className="p-card solid flex flex-col items-center gap-2 py-14 text-center">
              <BookOpen size={28} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
              <h2 className="text-[15px] font-semibold text-ink">{c.emptyTitle}</h2>
              <p className="max-w-sm text-[13px] text-ink-2">{c.emptyText}</p>
              <Link href="/books" className="p-btn mt-2">{c.reset}</Link>
            </div>
          ) : (
            <>
              <p className="mb-3 text-[13px] text-ink-2">{data.pagination.total} {c.results}</p>
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
                {data.items.map((it) => {
                  const pct = it.capacityPages && it.currentPages != null ? Math.min(100, Math.round((it.currentPages / it.capacityPages) * 100)) : null;
                  return (
                    <li key={it.id}>
                      <Link href={`/books/${encodeURIComponent(it.slug)}`} className="p-card p-lift flex h-full flex-col gap-2 !p-3 text-inherit no-underline">
                        <Cover item={it} />
                        <div className="flex flex-wrap gap-1">
                          <span className={`p-badge ${statusTone[it.status]}`}>{statusLabel[it.status]}</span>
                          {it.qrate && <span className="p-badge brand">Qrate {it.qrate.overallGrade}</span>}
                          {it.isSample && <span className="p-badge warn">Sample</span>}
                        </div>
                        <h2 className="line-clamp-2 text-[14px] font-semibold leading-snug text-ink">{it.title}</h2>
                        {it.authors.length > 0 && <p className="line-clamp-1 text-[12.5px] text-ink-2">{c.by} {it.authors.map((a) => a.name).join(', ')}</p>}
                        {it.status === 'accepting_chapters' && pct != null && it.capacityPages && (
                          <div className="mt-auto pt-1">
                            <div className="p-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${pct}%`}><i style={{ width: `${pct}%` }} /></div>
                            <p className="mt-1 text-[11.5px] text-ink-2">{it.capacityPages - (it.currentPages ?? 0)} {c.pagesLeft}</p>
                          </div>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>

              {data.pagination.totalPages > 1 && (
                <nav className="mt-6 flex items-center justify-center gap-3" aria-label="Pagination">
                  {data.pagination.page > 1 ? <Link className="p-btn" href={pageHref(data.pagination.page - 1)}>{c.prev}</Link> : <span className="p-btn" aria-disabled="true">{c.prev}</span>}
                  <span className="text-[13px] text-ink-2">{c.page} {data.pagination.page} {c.of} {data.pagination.totalPages}</span>
                  {data.pagination.page < data.pagination.totalPages ? <Link className="p-btn" href={pageHref(data.pagination.page + 1)}>{c.next}</Link> : <span className="p-btn" aria-disabled="true">{c.next}</span>}
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
