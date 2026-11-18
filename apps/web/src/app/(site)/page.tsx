import Link from 'next/link';
import { ArrowRight, BookOpen, CalendarDays, Globe, Headphones, LifeBuoy, PenLine, Rocket, Search, ShieldCheck, Sparkles, Star, Trophy, Wand2 } from 'lucide-react';
import { getMessages } from '../../i18n/server';

/*
 * P1-T06 Home page v1. Built only from style-guide patterns (http://localhost:4321/admin/dev/design/):
 * .show aurora hero + moving heading gradient, .eyebrow, .pub-btn CTAs with shine, .pub-flow,
 * .p-card / .p-bento glass tiles, .p-lift hover. No data API yet, so content tiles show honest
 * "launching soon" states (never invented books, authors or numbers).
 */
export default async function HomePage() {
  const { t } = await getMessages();
  const h = t.home;

  const steps = [
    { icon: PenLine, title: h.step1, text: h.step1d },
    { icon: ShieldCheck, title: h.step2, text: h.step2d },
    { icon: Star, title: h.step3, text: h.step3d },
    { icon: Rocket, title: h.step4, text: h.step4d },
  ];
  const tiles = [
    { cls: 'c8 r2', icon: BookOpen, title: h.newTitle, text: h.soonNew, cta: { label: h.seeOpen, href: '/books?status=open' } },
    { cls: 'c4', icon: Sparkles, title: h.fillingTitle, text: h.soonFilling },
    { cls: 'c4', icon: Trophy, title: h.authorsTitle, text: h.soonAuthors },
    { cls: 'c6', icon: Headphones, title: h.audioTitle, text: h.soonAudio },
    { cls: 'c6', icon: CalendarDays, title: h.eventsTitle, text: h.soonEvents },
  ];
  const services = [
    { icon: Rocket, title: t.menu.servicesPublish, text: h.svcPublishD, href: '/pricing' },
    { icon: Wand2, title: t.menu.servicesRawToFine, text: h.svcRawD, href: '/services/raw-to-fine' },
    { icon: Globe, title: t.menu.servicesWeb, text: h.svcWebD, href: '/services/website-development' },
    { icon: LifeBuoy, title: t.menu.servicesConsult, text: h.svcConsultD, href: '/services/consultation' },
  ];

  return (
    <>
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <div className="show !px-5 !py-14 sm:!px-10 sm:!py-20">
          <span className="blob b1" aria-hidden="true" /><span className="blob b2" aria-hidden="true" /><span className="blob b3" aria-hidden="true" />
          <span className="eyebrow"><Sparkles size={14} strokeWidth={1.75} aria-hidden="true" />{h.eyebrow}</span>
          <h3 role="heading" aria-level={1}>{h.title1}<br />{h.title2}</h3>
          <p>{h.lead}</p>
          <div className="relative flex flex-wrap justify-center gap-3">
            <Link href="/register" className="pub-btn prim">{h.ctaStart}<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /></Link>
            <Link href="/books" className="pub-btn sec2">{h.ctaExplore}</Link>
          </div>

          <div className="pub-flow" aria-hidden="true">
            <div className="st"><span className="doc"><i /><i /><i /><i /></span><b>{h.flowArticle}</b></div>
            <span className="arr" />
            <div className="st"><span className="seal">Qrate</span><b>{h.flowReview}</b></div>
            <span className="arr" />
            <div className="st"><span className="cover"><span className="live">{h.flowLive}</span></span><b>{h.flowBook}</b></div>
          </div>
        </div>

        {/* Search entry */}
        <form action="/search" method="get" role="search" className="p-glass mx-auto -mt-7 flex max-w-2xl items-center gap-2 p-2 relative z-10">
          <label htmlFor="home-q" className="sr-only">{h.searchLabel}</label>
          <div className="p-affix flex-1 !border-transparent !bg-transparent">
            <Search size={16} strokeWidth={1.75} className="wi" aria-hidden="true" />
            <input id="home-q" name="q" type="search" placeholder={t.search} autoComplete="off" maxLength={120} />
          </div>
          <button type="submit" className="p-btn primary large">{h.searchButton}</button>
        </form>
      </section>

      {/* How it works */}
      <section className="pub-sec" aria-labelledby="how">
        <h2 id="how">{h.howTitle}</h2>
        <p className="lead">{h.howLead}</p>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="p-card p-lift">
              <div className="mb-3 flex items-center justify-between">
                <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-accent-soft text-accent"><Icon size={18} strokeWidth={1.75} aria-hidden="true" /></span>
                <span className="text-[12px] font-semibold text-ink-2">0{i + 1}</span>
              </div>
              <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Bento: content (honest empty states until the catalogue API lands) */}
      <section className="pub-sec" aria-label={h.newTitle}>
        <div className="p-bento">
          {tiles.map(({ cls, icon: Icon, title, text, cta }) => (
            <article key={title} className={`p-card ${cls} flex flex-col gap-2`}>
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
                <span className="p-badge brand">{h.soonTitle}</span>
              </div>
              <div className="flex flex-1 items-start gap-3">
                <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-accent-soft text-accent"><Icon size={18} strokeWidth={1.75} aria-hidden="true" /></span>
                <p className="text-[13px] leading-relaxed text-ink-2">{text}</p>
              </div>
              {cta && <Link href={cta.href} className="p-btn self-start">{cta.label}<ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" /></Link>}
            </article>
          ))}
        </div>
      </section>

      {/* Services */}
      <section className="pub-sec" aria-labelledby="svc">
        <h2 id="svc">{h.servicesTitle}</h2>
        <p className="lead">{h.servicesLead}</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {services.map(({ icon: Icon, title, text, href }) => (
            <Link key={href} href={href} className="p-card p-lift flex flex-col gap-2 text-inherit no-underline">
              <Icon size={20} strokeWidth={1.75} className="text-accent" aria-hidden="true" />
              <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
              <p className="flex-1 text-[13px] leading-relaxed text-ink-2">{text}</p>
              <span className="p-link">{h.learnMore}<ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" /></span>
            </Link>
          ))}
        </div>
      </section>

      {/* FAQ (AEO: direct answers + FAQPage schema) */}
      <section className="pub-sec" aria-labelledby="faq">
        <h2 id="faq">{h.faqTitle}</h2>
        <p className="lead">{h.faqLead}</p>
        <div className="grid gap-3 lg:grid-cols-2">
          {h.faq.map((f) => (
            <details key={f.q} className="p-card p-faq group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14.5px] font-semibold text-ink">
                {f.q}
                <span className="grid h-7 w-7 flex-none place-items-center rounded-[8px] bg-accent-soft text-accent transition-transform duration-base group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="mt-3 text-[13.5px] leading-relaxed text-ink-2">{f.a}</p>
            </details>
          ))}
        </div>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify([
            { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: h.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
            { '@context': 'https://schema.org', '@type': 'Organization', name: 'WAIMS', url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000', logo: '/icon.svg' },
          ]).replace(/</g, '\\u003c') }}
        />
      </section>

      {/* Closing CTA */}
      <section className="pub-sec">
        <div className="relative overflow-hidden rounded-[18px] px-6 py-12 text-center text-white sm:px-12" style={{ background: 'var(--grad-announce)' }}>
          <h2 className="text-[clamp(22px,2.6vw,30px)] font-bold tracking-tight">{h.ctaTitle}</h2>
          <p className="mx-auto mt-2 max-w-xl text-[15px] text-white/75">{h.ctaLead}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/register" className="pub-btn prim">{h.ctaStart}<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /></Link>
            <Link href="/books?status=accepting_chapters" className="pub-btn sec2 !text-white !border-white/20 !bg-white/10">{h.ctaContribute}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
