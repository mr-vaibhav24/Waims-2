import Link from 'next/link';
import { Dropdown } from '@waims/ui';
import { BookOpen, Search, SlidersHorizontal } from 'lucide-react';
import { getMessages } from '../../../i18n/server';
import { BookCard } from '../../../components/site/book-card';
import { catalogQuery, fetchCatalog } from '../../../lib/catalog';

/*
 * P1-T07 Catalogue (PLP). Style-guide classes only. Filters are a plain GET form (works without JS,
 * shareable URLs). Data from GET /api/catalog; honest states when not connected or empty.
 */
export const metadata = { title: 'Books & publications', description: 'Browse launched books, articles and white papers on WAIMS, or join a book that is open for chapters.', alternates: { canonical: '/books' } };

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';


export default async function CatalogPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { t } = await getMessages();
  const c = t.catalog;
  const query = catalogQuery(sp);
  const { connected, data } = await fetchCatalog(query);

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
                {data.items.map((it) => <li key={it.id}><BookCard item={it} t={t} /></li>)}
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
