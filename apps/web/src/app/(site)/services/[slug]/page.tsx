import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import { getService, SERVICES } from '../../../../content/services';
import { breadcrumbs, faqPage, JsonLd, SITE_URL } from '../../../../components/site/json-ld';
import { UnifiedBookingForm } from '../../../../components/consultations/unified-booking-form';

/* Service landing pages: answer-first summary, who it is for, what is included, steps, FAQ, one CTA. */
export const dynamicParams = false;
export function generateStaticParams() { return SERVICES.map((s) => ({ slug: s.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = getService((await params).slug);
  if (!s) return {};
  return { title: s.name, description: s.summary.slice(0, 158), alternates: { canonical: `/services/${s.slug}` }, openGraph: { title: s.name, description: s.tagline, type: 'website' } };
}

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const s = getService((await params).slug);
  if (!s) notFound();
  const others = SERVICES.filter((x) => x.slug !== s.slug);

  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <nav aria-label="Breadcrumb" className="mb-3 text-[12.5px] text-ink-2"><Link href="/" className="hover:text-ink">Home</Link> / <span>Services</span> / <span className="text-ink">{s.name}</span></nav>
        <div className="show !px-5 !py-12 sm:!px-10 sm:!py-16">
          <span className="blob b1" aria-hidden="true" /><span className="blob b2" aria-hidden="true" />
          <span className="eyebrow">Service</span>
          <h1 className="!text-[clamp(28px,4vw,44px)]">{s.name}</h1>
          <p>{s.tagline}</p>
          <div className="relative flex flex-wrap justify-center gap-3">
            <Link href={s.cta.href} className="pub-btn prim">{s.cta.label}<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /></Link>
            <Link href="/pricing" className="pub-btn sec2">See pricing</Link>
          </div>
        </div>
      </section>

      <section className="pub-sec" aria-labelledby="what">
        <h2 id="what">What is {s.name.split(' (')[0]}?</h2>
        <p className="lead max-w-3xl">{s.summary}</p>
        <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
          <div className="p-card glass">
            <h3 className="mb-2 text-[15px] font-semibold text-ink">Who it is for</h3>
            <ul className="grid gap-2">{s.forWhom.map((w) => <li key={w} className="flex gap-2 text-[13.5px] text-ink"><Check size={16} className="mt-0.5 flex-none text-ok" aria-hidden="true" />{w}</li>)}</ul>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {s.includes.map((i) => (
              <div key={i.title} className="p-card p-lift"><h3 className="text-[15px] font-semibold text-ink">{i.title}</h3><p className="mt-1 text-[13px] leading-relaxed text-ink-2">{i.text}</p></div>
            ))}
          </div>
        </div>
      </section>

      {s.slug === 'consultation' && (
        <section className="pub-sec" aria-labelledby="book">
          <div className="flex items-center justify-between mb-2">
            <h2 id="book">Book a session</h2>
            <Link href="/book" className="p-link text-[13px]">
              Full Booking Portal →
            </Link>
          </div>
          <p className="lead">Choose a time that suits you. Sessions are online; the video link comes by email.</p>
          <div className="max-w-4xl"><UnifiedBookingForm next={`/services/${s.slug}#book`} /></div>
        </section>
      )}

      <section className="pub-sec" aria-labelledby="how">
        <h2 id="how">How it works</h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {s.steps.map((st, i) => (
            <li key={st} className="p-card p-lift"><span className="text-[12px] font-semibold text-accent">Step {i + 1}</span><p className="mt-1 text-[14.5px] font-semibold text-ink">{st}</p></li>
          ))}
        </ol>
      </section>

      <section className="pub-sec" aria-labelledby="faq">
        <h2 id="faq">Questions</h2>
        <div className="grid gap-3 lg:grid-cols-2">
          {s.faq.map((f) => (
            <details key={f.q} className="p-card p-faq group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14.5px] font-semibold text-ink">{f.q}
                <span className="grid h-7 w-7 flex-none place-items-center rounded-[8px] bg-accent-soft text-accent transition-transform duration-base group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="mt-3 text-[13.5px] leading-relaxed text-ink-2">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="pub-sec" aria-labelledby="more">
        <h2 id="more">Other services</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {others.map((o) => (
            <Link key={o.slug} href={`/services/${o.slug}`} className="p-card p-lift flex flex-col gap-1 text-inherit no-underline">
              <h3 className="text-[15px] font-semibold text-ink">{o.name}</h3><p className="flex-1 text-[13px] text-ink-2">{o.tagline}</p>
              <span className="p-link">Learn more<ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" /></span>
            </Link>
          ))}
        </div>
      </section>

      <JsonLd data={[
        { '@context': 'https://schema.org', '@type': 'Service', name: s.name, description: s.summary, provider: { '@type': 'Organization', name: 'WAIMS', url: SITE_URL }, areaServed: 'IN', url: `${SITE_URL}/services/${s.slug}` },
        faqPage(s.faq),
        breadcrumbs([['Home', '/'], ['Services', `/services/${s.slug}`], [s.name, `/services/${s.slug}`]]),
      ]} />
    </>
  );
}
