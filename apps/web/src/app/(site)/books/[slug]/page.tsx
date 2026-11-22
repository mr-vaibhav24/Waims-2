import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft, BadgeCheck, BookOpen, FileText, Headphones, PenLine, ShoppingBag, Sparkles } from 'lucide-react';
import { getMessages } from '../../../../i18n/server';
import { fetchBook, type CatalogItem } from '../../../../lib/catalog';
import { defaultAcceptanceCertificateStore, defaultDownloadsPrintStore, defaultScreenApisStore } from '@waims/db';
import { DownloadMenu } from '../../../../components/reader/download-menu';
import { CiteThis } from '../../../../components/site/cite-this';
import { breadcrumbs, JsonLd, SITE_URL } from '../../../../components/site/json-ld';
import { BookReviews } from '../../../../components/reviews/book-reviews';
import { AudioBadgeIndicator } from '../../../../components/audio/audio-badge';

/*
 * P1-T09 Book page (PDP). Style-guide classes only (.p-card, .p-btn, .pub-btn, .p-badge, .p-bar, .p-lift).
 * Data: GET /api/catalog/[slug] (published items only, confirmed Qrate only). Honest states:
 * 404 when the book does not exist, "being connected" when the catalogue API is not live yet.
 */
type Params = Promise<{ slug: string }>;

/** P1-T14: per-book title, description, canonical URL and share preview (sample books are noindex). */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const res = await fetchBook((await params).slug);
  if (res.state !== 'ok') return { title: 'Book' };
  const { item, authors } = res.data as typeof res.data & { item: { publishedAt?: string; isbn?: string | null; doi?: string | null; language?: string } };
  const description = (item.description || item.subtitle || `${item.title} on WAIMS`).slice(0, 300);
  return {
    title: item.title,
    description,
    alternates: { canonical: `/books/${item.slug}` },
    robots: item.isSample ? { index: false, follow: false } : undefined,
    openGraph: { type: 'book', title: item.title, description, images: item.coverUrl ? [item.coverUrl] : undefined, authors: authors.map((a) => a.name) },
    // Google Scholar (Highwire Press) tags so published work is indexed as scholarly content (P1-T14)
    other: item.isSample ? {} : {
      citation_title: item.title,
      citation_author: authors.map((a) => a.name),
      citation_publisher: 'WAIMS',
      ...(item.publishedAt ? { citation_publication_date: item.publishedAt.slice(0, 10).replace(/-/g, '/') } : {}),
      ...(item.isbn ? { citation_isbn: item.isbn } : {}),
      ...(item.doi ? { citation_doi: item.doi } : {}),
      citation_language: item.language || 'en',
    },
  };
}

export default async function BookPage({ params }: { params: Params }) {
  const { slug } = await params;
  const { t, locale } = await getMessages();
  const b = t.book;
  const c = t.catalog;
  const res = await fetchBook(slug);

  if (res.state === 'missing') notFound();

  if (res.state === 'offline') {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Link href="/books" className="p-link mb-4"><ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />{b.back}</Link>
        <div className="p-card solid flex flex-col items-center gap-2 py-14 text-center">
          <BookOpen size={28} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
          <h1 className="text-[15px] font-semibold text-ink">{b.offlineTitle}</h1>
          <p className="max-w-sm text-[13px] text-ink-2">{b.offlineText}</p>
        </div>
      </div>
    );
  }

  if (res.state !== 'ok') return notFound();
  const { item, chapters, authors, sampleDataActive } = res.data;
  // Download menu only when the author allowed it (fails closed); certificate badge when one is active
  const dl = defaultDownloadsPrintStore.getBook(item.id);
  const audioBadge = defaultScreenApisStore.getAudioBadge(item.id);
  const cert = defaultAcceptanceCertificateStore.listForAuthor({ id: 'system', role: 'super_admin' }).find((x) => x.publicationId === item.id && x.status === 'active') ?? null;
  const statusLabel: Record<CatalogItem['status'], string> = { published: c.statusPublished, accepting_chapters: c.statusOpen, pre_launch: c.statusPre };
  const statusTone: Record<CatalogItem['status'], string> = { published: 'ok', accepting_chapters: 'brand', pre_launch: 'info' };
  const langLabel = { en: c.langEn, hi: c.langHi, bilingual: c.langBi }[item.language];
  const description = locale === 'hi' && item.hindiDescription ? item.hindiDescription : item.description;
  const pct = item.capacityPages && item.currentPages != null ? Math.min(100, Math.round((item.currentPages / item.capacityPages) * 100)) : null;
  const meta: [string, string | null][] = [
    [b.language, langLabel],
    [b.pages, item.pageCount ? String(item.pageCount) : null],
    [b.subject, item.stream],
    [b.isbn, item.isbn],
    [b.doi, item.doi],
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/books" className="p-link mb-5"><ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />{b.back}</Link>
      {(sampleDataActive || item.isSample) && <p className="mb-5 rounded-[10px] bg-warn-bg px-3 py-2 text-[12.5px] text-warn">{b.sample}</p>}

      <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
        {/* Cover */}
        <div className="lg:sticky lg:top-20 lg:self-start">
          {item.coverUrl ? (
            <img src={item.coverUrl} alt={item.title} className="aspect-[3/4] w-full rounded-[14px] object-cover shadow-lg" />
          ) : (
            <div className="relative grid aspect-[3/4] w-full place-items-end overflow-hidden rounded-[14px] p-5 text-white shadow-lg" style={{ background: 'var(--grad-fresh)' }} aria-hidden="true">
              <span className="absolute inset-y-0 left-0 w-3 bg-black/20" />
              <span className="text-[20px] font-bold leading-snug">{item.title}</span>
            </div>
          )}
        </div>

        {/* Main */}
        <div className="flex min-w-0 flex-col gap-6">
          <header className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`p-badge ${statusTone[item.status]}`}>{statusLabel[item.status]}</span>
              {item.qrate && <span className="p-badge brand">Qrate {item.qrate.overallGrade}</span>}
              <AudioBadgeIndicator badge={audioBadge} />
            </div>
            <h1 className="text-[clamp(24px,3vw,34px)] font-bold leading-tight tracking-tight text-ink">{item.title}</h1>
            {item.hindiTitle && <p lang="hi" className="text-[17px] text-ink-2">{item.hindiTitle}</p>}
            {item.subtitle && <p className="text-[16px] text-ink-2">{item.subtitle}</p>}
            {authors.length > 0 && (
              <p className="text-[14px] text-ink-2">{b.by}{' '}
                {authors.map((a, i) => (
                  <span key={a.id}>{i > 0 && ', '}<Link href={`/authors/${encodeURIComponent(a.id)}`} className="p-link">{a.name}</Link></span>
                ))}
              </p>
            )}
            <div className="mt-1 flex flex-wrap gap-3">
              {item.status === 'published' && <Link href={`/read/${encodeURIComponent(item.slug)}`} className="pub-btn prim"><BookOpen size={18} strokeWidth={1.75} aria-hidden="true" />{b.read}</Link>}
              {item.status === 'accepting_chapters' && <Link href={`/register?next=${encodeURIComponent(`/books/${item.slug}`)}`} className="pub-btn prim"><PenLine size={18} strokeWidth={1.75} aria-hidden="true" />{b.contribute}</Link>}
              {item.status === 'published' && <Link href="/pricing" className="pub-btn sec2"><ShoppingBag size={18} strokeWidth={1.75} aria-hidden="true" />{b.buy}</Link>}
              {audioBadge.hasAudio && (
                <Link href="/audio" className="pub-btn sec2">
                  <Headphones size={18} strokeWidth={1.75} aria-hidden="true" />
                  Listen
                </Link>
              )}
              {item.status === 'published' && dl?.allowDownload && <DownloadMenu bookId={item.id} watermarked={dl.isPaid} />}
            </div>
            {cert && (
              <Link href={`/verify/acceptance/${cert.registrationNumber}`} className="group flex w-fit items-center gap-2.5 rounded-[12px] border border-[var(--p-border)] bg-[var(--p-surface)] px-3 py-2 text-inherit no-underline transition-all hover:-translate-y-px hover:shadow-[0_10px_24px_-16px_rgba(15,23,42,.35)]">
                <span className="p-grad-ok grid h-8 w-8 place-items-center rounded-full"><BadgeCheck size={16} aria-hidden="true" /></span>
                <span><b className="block text-[13px] text-ink">Accepted for publication by WAIMS</b><span className="font-mono text-[11.5px] text-ink-2 group-hover:text-accent">{cert.registrationNumber} · verify</span></span>
              </Link>
            )}
          </header>

          {item.status === 'accepting_chapters' && pct != null && item.capacityPages && (
            <section className="p-card" aria-label={b.capacity}>
              <div className="mb-2 flex items-center justify-between text-[13px]"><b className="text-ink">{b.capacity}</b><span className="text-ink-2">{pct}%</span></div>
              <div className="p-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={b.capacity}><i style={{ width: `${pct}%` }} /></div>
              <p className="mt-2 text-[12.5px] text-ink-2">{item.currentPages} {b.pagesFilled} · {item.capacityPages - (item.currentPages ?? 0)} {b.pagesLeft}</p>
            </section>
          )}

          <div className="grid gap-6 xl:grid-cols-[1fr_280px]">
            <div className="flex min-w-0 flex-col gap-6">
              {description && (
                <section className="p-card solid">
                  <h2 className="mb-2 text-[15px] font-semibold text-ink">{b.about}</h2>
                  <p className="whitespace-pre-line text-[14px] leading-relaxed text-ink">{description}</p>
                  {item.keywords?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">{item.keywords.map((k) => <span key={k} className="p-badge">{k}</span>)}</div>
                  )}
                </section>
              )}

              <section className="p-card solid">
                <h2 className="mb-3 text-[15px] font-semibold text-ink">{b.chapters}</h2>
                {chapters.length === 0 ? (
                  <p className="text-[13px] text-ink-2">{b.noChapters}</p>
                ) : (
                  <ol className="divide-y divide-[var(--p-border)]">
                    {chapters.map((ch) => (
                      <li key={ch.id} className="flex gap-3 py-3">
                        <span className="grid h-8 w-8 flex-none place-items-center rounded-[9px] bg-accent-soft text-[12px] font-semibold text-accent">{ch.chapterNumber}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-[14px] font-semibold text-ink">{ch.title}</h3>
                            {ch.isPreviewFree && <span className="p-badge ok">{b.preview}</span>}
                          </div>
                          {ch.author && <p className="text-[12.5px] text-ink-2">{ch.author.name}{ch.pageCount ? ` · ${ch.pageCount} ${b.pages.toLowerCase()}` : ''}</p>}
                          {ch.abstract && <p className="mt-1 line-clamp-2 text-[13px] text-ink-2">{ch.abstract}</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              <BookReviews
                bookId={item.id}
                bookTitle={item.title}
                authorId={authors[0]?.id}
                authorName={authors[0]?.name}
              />
            </div>

            <aside className="flex flex-col gap-6">
              <section className="p-card solid">
                <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-ink"><FileText size={16} strokeWidth={1.75} aria-hidden="true" />{b.details}</h2>
                <dl className="grid gap-2 text-[13px]">
                  {meta.filter(([, v]) => v).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3"><dt className="text-ink-2">{k}</dt><dd className="text-right font-medium text-ink break-all">{v}</dd></div>
                  ))}
                </dl>
              </section>

              {/* P2-T19-S4: AI-Use Provenance Statement */}
              <section className="p-card solid" aria-label="AI-use disclosure">
                <div className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                  <Sparkles size={16} strokeWidth={1.75} className="text-accent" aria-hidden="true" />
                  AI-Use Disclosure
                </div>
                <div className="mt-2.5 rounded-[10px] bg-[var(--p-surface-2)] p-3 text-[12.5px] leading-relaxed text-ink-2">
                  {item.aiAssistedPct != null && item.aiAssistedPct > 0 ? (
                    <>
                      <span className="font-semibold text-ink">AI-Assisted ({item.aiAssistedPct}%)</span>: Verified and refined with AI assistive editing tools. Original authorship and final editorial accountability remain 100% with the human author.
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-ink">Human Authored (0% AI)</span>: Written, structured, and verified entirely by the human author without generative AI writing tools.
                    </>
                  )}
                </div>
                <Link href="/policies/ai-use" className="mt-2.5 inline-flex items-center gap-1 text-[11.5px] text-accent hover:underline">
                  Read WAIMS AI Disclosure Standard &rarr;
                </Link>
              </section>

              {item.qrate && (
                <section className="p-glass p-5">
                  <h2 className="mb-2 flex items-center gap-2 text-[15px] font-semibold text-ink"><BadgeCheck size={16} strokeWidth={1.75} className="text-accent" aria-hidden="true" />{b.qrateTitle}</h2>
                  <p className="text-[34px] font-bold leading-none tracking-tight text-ink">{item.qrate.overallGrade}</p>
                  <p className="mt-1 text-[13px] text-ink-2">{b.qrateScore} {item.qrate.overallScore}/100</p>
                  <p className="mt-2 text-[12px] text-ink-2">{b.qrateNote}</p>
                </section>
              )}

              {authors.length > 0 && (
                <section className="p-card solid">
                  <h2 className="mb-3 text-[15px] font-semibold text-ink">{b.authors}</h2>
                  <ul className="grid gap-2">
                    {authors.map((a) => (
                      <li key={a.id}>
                        <Link href={`/authors/${encodeURIComponent(a.id)}`} className="flex items-center gap-3 rounded-[10px] p-1.5 hover:bg-[var(--p-hover)]">
                          <span className="grid h-9 w-9 flex-none place-items-center rounded-[9px] bg-[#2E2E30] text-[12px] font-semibold text-white">{a.name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase()}</span>
                          <span className="min-w-0"><span className="block truncate text-[13px] font-semibold text-ink">{a.name}</span>{a.institution && <span className="block truncate text-[12px] text-ink-2">{a.institution}</span>}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {item.status === 'published' && !item.isSample && (
                <CiteThis data={{ title: item.title, authors: authors.map((a) => a.name), year: item.publishedAt ? item.publishedAt.slice(0, 4) : null, publisher: 'WAIMS', isbn: item.isbn, doi: item.doi, url: `${SITE_URL}/books/${item.slug}` }} />
              )}
            </aside>
          </div>
        </div>
      </div>
      {!item.isSample && <JsonLd data={[
        { '@context': 'https://schema.org', '@type': item.type === 'book' ? 'Book' : 'ScholarlyArticle', name: item.title, url: `${SITE_URL}/books/${item.slug}`, description: item.description ?? undefined,
          author: authors.map((a) => ({ '@type': 'Person', name: a.name })), publisher: { '@type': 'Organization', name: 'WAIMS' },
          ...(item.isbn ? { isbn: item.isbn } : {}), ...(item.doi ? { identifier: `https://doi.org/${item.doi}` } : {}),
          ...(item.publishedAt ? { datePublished: item.publishedAt.slice(0, 10) } : {}),
          inLanguage: item.language === 'hi' ? 'hi' : item.language === 'bilingual' ? ['en', 'hi'] : 'en', ...(item.coverUrl ? { image: item.coverUrl } : {}) },
        breadcrumbs([['Home', '/'], ['Books', '/books'], [item.title, `/books/${item.slug}`]]),
      ]} />}
    </div>
  );
}
