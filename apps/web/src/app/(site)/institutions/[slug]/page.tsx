import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BadgeCheck, ExternalLink, MapPin } from 'lucide-react';
import { getMessages } from '../../../../i18n/server';
import { fetchPublic, initials, SAFE_ID, type CatalogAuthor, type CatalogItem } from '../../../../lib/catalog';
import { BookCard, NoticeCard } from '../../../../components/site/book-card';

/*
 * P1-T10 Institution profile. Data contract (assigned to Antigravity, bridge 2026-11-20):
 * GET /api/institutions/public/[slug] -> { success, institution, members, works, sampleDataActive }.
 * Verified institutions only; until the API exists the page shows "being connected".
 */
interface InstitutionProfile {
  institution: {
    id: string; slug: string; name: string; type: string | null; city: string | null; state: string | null; country: string | null;
    websiteUrl: string | null; about: string | null; logoUrl: string | null; verifiedAt: string | null; isSample: boolean;
  };
  members: CatalogAuthor[];
  works: CatalogItem[];
  sampleDataActive: boolean;
}
const safeHttps = (u: string | null) => (u && /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : null);

export default async function InstitutionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SAFE_ID.test(slug)) notFound();
  const { t } = await getMessages();
  const p = t.profile;
  const res = await fetchPublic<InstitutionProfile>(`/api/institutions/public/${encodeURIComponent(slug)}`);
  if (res.state === 'missing') notFound();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/books" className="p-link mb-5"><ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />{t.book.back}</Link>
      {res.state !== 'ok' ? (
        <NoticeCard title={p.offlineTitle} text={p.offlineText} />
      ) : (
        (() => {
          const { institution: i, members, works, sampleDataActive } = res.data;
          const place = [i.city, i.state, i.country].filter(Boolean).join(', ');
          const site = safeHttps(i.websiteUrl);
          return (
            <div className="flex flex-col gap-8">
              {(sampleDataActive || i.isSample) && <p className="rounded-[10px] bg-warn-bg px-3 py-2 text-[12.5px] text-warn">{p.sample}</p>}
              <header className="show !py-10 text-left">
                <span className="blob b1" aria-hidden="true" /><span className="blob b2" aria-hidden="true" />
                <div className="relative flex flex-wrap items-center gap-5">
                  {safeHttps(i.logoUrl) ? (
                    <img src={i.logoUrl!} alt="" className="h-20 w-20 rounded-[18px] bg-white object-contain p-2 shadow-md" />
                  ) : (
                    <span className="grid h-20 w-20 place-items-center rounded-[18px] text-[24px] font-bold text-white shadow-md" style={{ background: 'var(--grad-fresh)' }} aria-hidden="true">{initials(i.name)}</span>
                  )}
                  <div className="min-w-0">
                    <h1 className="text-[clamp(22px,3vw,32px)] font-bold tracking-tight text-ink">{i.name}</h1>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-[13px] text-ink-2">
                      {i.verifiedAt && <span className="p-badge ok"><BadgeCheck size={13} strokeWidth={1.75} aria-hidden="true" />{p.verified}</span>}
                      {i.type && <span>{i.type}</span>}
                      {place && <span className="inline-flex items-center gap-1"><MapPin size={13} strokeWidth={1.75} aria-hidden="true" />{place}</span>}
                      {site && <a href={site} target="_blank" rel="noopener noreferrer nofollow" className="p-link">{p.website}<ExternalLink size={13} strokeWidth={1.75} aria-hidden="true" /></a>}
                    </div>
                  </div>
                </div>
              </header>

              {i.about && (
                <section className="p-card solid">
                  <h2 className="mb-2 text-[15px] font-semibold text-ink">{p.about}</h2>
                  <p className="whitespace-pre-line text-[14px] leading-relaxed text-ink">{i.about}</p>
                </section>
              )}

              <section>
                <h2 className="mb-3 text-[17px] font-semibold text-ink">{p.works}</h2>
                {works.length === 0 ? <p className="text-[13px] text-ink-2">{p.noWorks}</p> : (
                  <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{works.map((w) => <li key={w.id}><BookCard item={w} t={t} /></li>)}</ul>
                )}
              </section>

              {members.length > 0 && (
                <section>
                  <h2 className="mb-3 text-[17px] font-semibold text-ink">{p.members}</h2>
                  <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {members.map((m) => (
                      <li key={m.id}>
                        <Link href={`/authors/${encodeURIComponent(m.id)}`} className="p-card p-lift flex items-center gap-3 !p-3 text-inherit no-underline">
                          <span className="grid h-10 w-10 flex-none place-items-center rounded-[10px] bg-[#2E2E30] text-[13px] font-semibold text-white">{initials(m.name)}</span>
                          <span className="min-w-0"><span className="block truncate text-[13.5px] font-semibold text-ink">{m.title ? `${m.title} ` : ''}{m.name}</span>{m.institution && <span className="block truncate text-[12px] text-ink-2">{m.institution}</span>}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          );
        })()
      )}
    </div>
  );
}
