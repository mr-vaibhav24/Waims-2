import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { getMessages } from '../../../../i18n/server';
import { fetchPublic, initials, SAFE_ID, type CatalogAuthor, type CatalogItem } from '../../../../lib/catalog';
import { BookCard, NoticeCard } from '../../../../components/site/book-card';
import { FollowButton } from '../../../../components/authors/follow-button';

/*
 * P1-T10 Author profile. Data: GET /api/authors/[id] (page-data-apis contract). Public, published
 * works only. External links are rendered only for https URLs / known ID formats.
 */
export const metadata = { robots: { index: true, follow: true } };

interface AuthorProfile {
  author: CatalogAuthor & {
    designation: string | null; photoUrl: string | null; phdStream: string | null; academicSummary: string | null;
    orcidId: string | null; googleScholarId: string | null; websiteUrl: string | null; joinedAt: string; isSample: boolean;
  };
  works: CatalogItem[];
  stats: { totalPublishedWorks: number; confirmedQrateCount: number; averageQrateScore: number | null };
  sampleDataActive: boolean;
}

const safeHttps = (u: string | null) => (u && /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : null);

export default async function AuthorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!SAFE_ID.test(id)) notFound();
  const { t, locale } = await getMessages();
  const p = t.profile;
  const res = await fetchPublic<AuthorProfile>(`/api/authors/${encodeURIComponent(id)}`);
  if (res.state === 'missing') notFound();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/books" className="p-link mb-5"><ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />{t.book.back}</Link>
      {res.state !== 'ok' ? (
        <NoticeCard title={p.offlineTitle} text={p.offlineText} />
      ) : (
        (() => {
          const { author: a, works, stats, sampleDataActive } = res.data;
          const orcid = a.orcidId && /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(a.orcidId) ? `https://orcid.org/${a.orcidId}` : null;
          const scholar = a.googleScholarId && /^[\w-]{6,20}$/.test(a.googleScholarId) ? `https://scholar.google.com/citations?user=${a.googleScholarId}` : null;
          const site = safeHttps(a.websiteUrl);
          const links = [['ORCID', orcid], ['Google Scholar', scholar], [p.website, site]].filter(([, u]) => u) as [string, string][];
          return (
            <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
              <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
                {(sampleDataActive || a.isSample) && <p className="rounded-[10px] bg-warn-bg px-3 py-2 text-[12.5px] text-warn">{p.sample}</p>}
                <section className="p-card solid flex flex-col items-center gap-2 text-center">
                  {safeHttps(a.photoUrl) ? (
                    <img src={a.photoUrl!} alt={a.name} className="h-24 w-24 rounded-[22px] object-cover" />
                  ) : (
                    <span className="grid h-24 w-24 place-items-center rounded-[22px] text-[28px] font-bold text-white" style={{ background: 'var(--grad-fresh)' }} aria-hidden="true">{initials(a.name)}</span>
                  )}
                  <h1 className="text-[20px] font-bold text-ink">{a.title ? `${a.title} ` : ''}{a.name}</h1>
                  {a.designation && <p className="text-[13px] text-ink-2">{a.designation}</p>}
                  {a.institution && <p className="text-[13px] font-medium text-ink">{a.institution}</p>}
                  {a.phdStream && <span className="p-badge brand">{a.phdStream}</span>}
                  <FollowButton targetId={a.id} targetType="author" className="mt-2" />
                  <p className="text-[12px] text-ink-2">{p.joined} {new Date(a.joinedAt).toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', { year: 'numeric', month: 'long' })}</p>
                </section>
                <section className="p-card solid">
                  <h2 className="mb-3 text-[14px] font-semibold text-ink">{p.stats}</h2>
                  <dl className="grid grid-cols-3 gap-2 text-center">
                    <div><dt className="text-[11.5px] text-ink-2">{p.totalWorks}</dt><dd className="text-[20px] font-bold text-ink">{stats.totalPublishedWorks}</dd></div>
                    <div><dt className="text-[11.5px] text-ink-2">{p.qrateCount}</dt><dd className="text-[20px] font-bold text-ink">{stats.confirmedQrateCount}</dd></div>
                    <div><dt className="text-[11.5px] text-ink-2">{p.avgQrate}</dt><dd className="text-[20px] font-bold text-ink">{stats.averageQrateScore ?? '—'}</dd></div>
                  </dl>
                </section>
                {links.length > 0 && (
                  <section className="p-card solid">
                    <h2 className="mb-2 text-[14px] font-semibold text-ink">{p.links}</h2>
                    <ul className="grid gap-1.5">
                      {links.map(([label, href]) => (
                        <li key={label}><a href={href} target="_blank" rel="noopener noreferrer nofollow" className="p-link">{label}<ExternalLink size={13} strokeWidth={1.75} aria-hidden="true" /></a></li>
                      ))}
                    </ul>
                  </section>
                )}
              </aside>

              <div className="flex min-w-0 flex-col gap-6">
                {a.academicSummary && (
                  <section className="p-card solid">
                    <h2 className="mb-2 text-[15px] font-semibold text-ink">{p.about}</h2>
                    <p className="whitespace-pre-line text-[14px] leading-relaxed text-ink">{a.academicSummary}</p>
                  </section>
                )}
                <section>
                  <h2 className="mb-3 text-[17px] font-semibold text-ink">{p.works}</h2>
                  {works.length === 0 ? (
                    <p className="text-[13px] text-ink-2">{p.noWorks}</p>
                  ) : (
                    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                      {works.map((w) => <li key={w.id}><BookCard item={w} t={t} /></li>)}
                    </ul>
                  )}
                </section>
              </div>
            </div>
          );
        })()
      )}
    </div>
  );
}
