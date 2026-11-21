import Link from 'next/link';
import { Fraunces, Noto_Serif_Devanagari } from 'next/font/google';
import {
  ArrowRight, ArrowUpRight, Award, BarChart3, BookOpen, Building2, Check, Globe, Headphones, LifeBuoy, Palette, PenLine, Rocket, Search, ShieldCheck, Star, Wand2,
} from 'lucide-react';
import { getMessages } from '../../i18n/server';
import { catalogQuery, fetchCatalog, type CatalogItem } from '../../lib/catalog';
import './home.css';

/*
 * Home page (P1-T06 v2). Owner decision 2026-11-21: the home page has its own editorial look (warm paper,
 * serif display, indigo + saffron); the style guide stays the rule for dashboards and admin. Styles live in
 * ./home.css under .hm only. Real books come from the catalogue; the hero art is an illustration with
 * placeholder labels ("Your book title"), never invented books, people or numbers.
 */
const display = Fraunces({ subsets: ['latin'], variable: '--hm-display', display: 'swap', axes: ['opsz', 'SOFT'] });
const displayHi = Noto_Serif_Devanagari({ subsets: ['devanagari'], weight: ['500', '600', '700'], variable: '--hm-display-hi', display: 'swap' });

const GENRES = ['Research', 'Fiction', 'Poetry', 'हिन्दी साहित्य', 'Theses', 'Memoir', 'Science', 'History', 'कविता', 'Essays', "Children's books", 'Education'];
const COVER_TONES = ['#1B2489', '#7A2E1D', '#0F4C45', '#3B1E5E', '#14161C', '#8A5A12'];
const tone = (s: string) => COVER_TONES[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % COVER_TONES.length]!;

function ShelfBook({ item }: { item: CatalogItem }) {
  const authors = item.authors.map((a) => a.name).join(', ');
  return (
    <Link href={`/books/${encodeURIComponent(item.slug)}`} className="hm-shelf-item">
      <span className="hm-shelf-cover" style={item.coverUrl ? undefined : { ['--tone' as string]: tone(item.slug) }}>
        {item.coverUrl ? <img src={item.coverUrl} alt="" /> : <span className="hm-gen-cover"><b>{item.title}</b><small>{authors}</small></span>}
      </span>
      <span className="hm-shelf-meta">
        <b>{item.title}</b>
        {authors && <small>{authors}</small>}
      </span>
    </Link>
  );
}

export default async function HomePage() {
  const { t } = await getMessages();
  const h = t.home;
  const shelf = await fetchCatalog(catalogQuery({ sort: 'newest' })).catch(() => ({ connected: false, data: null }));
  const books = (shelf.data?.items ?? []).slice(0, 4);

  const steps = [
    { n: '01', title: h.step1, text: h.step1d },
    { n: '02', title: h.step2, text: h.step2d },
    { n: '03', title: h.step3, text: h.step3d },
    { n: '04', title: h.step4, text: h.step4d },
  ];
  const features = [
    { icon: ShieldCheck, title: h.f2t, text: h.f2d },
    { icon: Award, title: h.f3t, text: h.f3d },
    { icon: Headphones, title: h.f4t, text: h.f4d },
    { icon: Palette, title: h.f5t, text: h.f5d },
    { icon: BarChart3, title: h.f6t, text: h.f6d },
  ];
  const services = [
    { icon: Rocket, title: t.menu.servicesPublish, text: h.svcPublishD, href: '/pricing' },
    { icon: Wand2, title: t.menu.servicesRawToFine, text: h.svcRawD, href: '/services/raw-to-fine' },
    { icon: Globe, title: t.menu.servicesWeb, text: h.svcWebD, href: '/services/website-development' },
    { icon: LifeBuoy, title: t.menu.servicesConsult, text: h.svcConsultD, href: '/services/consultation' },
  ];

  return (
    <div className={`hm ${display.variable} ${displayHi.variable}`}>
      {/* ---------- Hero ---------- */}
      <section className="hm-hero">
        <div className="hm-grain" aria-hidden="true" />
        <div className="hm-wrap hm-hero-grid">
          <div className="hm-hero-copy">
            <span className="hm-kicker"><span className="dot" aria-hidden="true" />{h.eyebrow}</span>
            <h1 className="hm-display">{h.heroTitleA}<br /><em>{h.heroTitleB}</em></h1>
            <p className="hm-lead">{h.heroLead}</p>
            <div className="hm-ctas">
              <Link href="/register" className="hm-btn prim">{h.ctaStart}<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /></Link>
              <Link href="/books" className="hm-btn ghost">{h.ctaExplore}</Link>
            </div>
            <ul className="hm-trust">
              {[h.trust1, h.trust2, h.trust3].map((x) => <li key={x}><Check size={15} strokeWidth={2.25} aria-hidden="true" />{x}</li>)}
            </ul>
            <form action="/search" method="get" role="search" className="hm-search">
              <label htmlFor="home-q" className="sr-only">{h.searchLabel}</label>
              <Search size={17} strokeWidth={1.75} aria-hidden="true" />
              <input id="home-q" name="q" type="search" placeholder={t.search} autoComplete="off" maxLength={120} />
              <button type="submit">{h.searchButton}</button>
            </form>
          </div>

          {/* Illustration: an open book being edited, its cover, the acceptance seal and Qrate (labels are placeholders) */}
          <div className="hm-art" aria-hidden="true">
            <div className="hm-glow" />
            <div className="hm-book">
              <div className="hm-page left">
                <span className="hm-chap">{h.mockChapter}</span>
                <i /><i /><i className="s" /><i /><i /><i className="s" /><i /><i className="xs" />
              </div>
              <div className="hm-page right">
                <i /><i className="s" />
                <span className="hm-mark"><i /></span>
                <i /><i /><i className="s" /><i />
                <div className="hm-suggest">
                  <span className="lbl"><PenLine size={12} strokeWidth={2} />{h.mockSuggest}</span>
                  <span className="txt"><del>very very important</del> <ins>essential</ins></span>
                  <span className="acc"><Check size={12} strokeWidth={2.5} />{h.mockAccept}</span>
                </div>
              </div>
              <span className="hm-spine" />
            </div>
            <div className="hm-cover">
              <span className="hm-cover-top">WAIMS</span>
              <b>{h.mockCover}</b>
              <small>{h.mockAuthor}</small>
            </div>
            <div className="hm-seal"><span className="ring"><Check size={16} strokeWidth={2.5} /></span>{h.mockCert}</div>
            <div className="hm-qrate"><Star size={13} strokeWidth={2} />Qrate <b>A</b></div>
          </div>
        </div>
      </section>

      {/* ---------- Genre ticker ---------- */}
      <div className="hm-ticker" aria-hidden="true">
        <div className="hm-ticker-track">
          {[...GENRES, ...GENRES].map((g, i) => <span key={i}>{g}<i>✦</i></span>)}
        </div>
      </div>

      {/* ---------- How it works ---------- */}
      <section className="hm-sec hm-wrap" aria-labelledby="how">
        <div className="hm-sec-head">
          <h2 id="how" className="hm-h2">{h.howTitle}</h2>
          <p className="hm-sub">{h.howLead}</p>
        </div>
        <ol className="hm-steps">
          {steps.map((s) => (
            <li key={s.n}>
              <span className="hm-num">{s.n}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- On the shelf (real catalogue) ---------- */}
      <section className="hm-sec hm-shelf-sec" aria-labelledby="shelf">
        <div className="hm-wrap">
          <div className="hm-sec-head row">
            <div>
              <h2 id="shelf" className="hm-h2">{h.shelfTitle}</h2>
              <p className="hm-sub">{h.shelfLead}</p>
            </div>
            <Link href="/books" className="hm-link">{h.shelfAll}<ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" /></Link>
          </div>
          {books.length > 0 ? (
            <div className="hm-shelf">
              {books.map((b) => <ShelfBook key={b.id} item={b} />)}
            </div>
          ) : (
            <div className="hm-shelf-empty">
              <BookOpen size={26} strokeWidth={1.5} aria-hidden="true" />
              <p>{h.shelfEmpty}</p>
              <Link href="/register" className="hm-btn prim sm">{h.ctaStart}<ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" /></Link>
            </div>
          )}
        </div>
      </section>

      {/* ---------- Features (dark) ---------- */}
      <section className="hm-dark" aria-labelledby="feat">
        <div className="hm-wrap hm-sec">
          <div className="hm-sec-head">
            <h2 id="feat" className="hm-h2">{h.featTitle}</h2>
            <p className="hm-sub">{h.featLead}</p>
          </div>
          <div className="hm-feat">
            <article className="hm-feat-big">
              <div>
                <PenLine size={22} strokeWidth={1.5} aria-hidden="true" />
                <h3>{h.f1t}</h3>
                <p>{h.f1d}</p>
              </div>
              <div className="hm-editor" aria-hidden="true">
                <div className="bar"><span /><span /><span /></div>
                <div className="doc">
                  <b>{h.mockChapter}</b>
                  <i /><i className="s" />
                  <span className="caret">/</span>
                  <div className="menu">
                    <span className="on">Heading</span><span>Quote</span><span>Bulleted list</span><span>Divider</span>
                  </div>
                </div>
              </div>
            </article>
            {features.map(({ icon: I, title, text }) => (
              <article key={title} className="hm-feat-card">
                <I size={22} strokeWidth={1.5} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Institutions ---------- */}
      <section className="hm-sec hm-wrap" aria-labelledby="inst">
        <div className="hm-inst">
          <div>
            <span className="hm-kicker"><Building2 size={14} strokeWidth={1.75} aria-hidden="true" />{h.instTitle}</span>
            <h2 id="inst" className="hm-h2">{h.instLead}</h2>
          </div>
          <div className="hm-inst-side">
            <ul>{[h.inst1, h.inst2, h.inst3].map((x) => <li key={x}><Check size={16} strokeWidth={2} aria-hidden="true" />{x}</li>)}</ul>
            <div className="hm-ctas">
              <Link href="/pricing" className="hm-btn prim">{h.instCta}<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /></Link>
              <Link href="/services/consultation" className="hm-btn ghost">{h.talkCta}</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Services ---------- */}
      <section className="hm-sec hm-wrap" aria-labelledby="svc">
        <div className="hm-sec-head">
          <h2 id="svc" className="hm-h2">{h.servicesTitle}</h2>
          <p className="hm-sub">{h.servicesLead}</p>
        </div>
        <div className="hm-services">
          {services.map(({ icon: I, title, text, href }) => (
            <Link key={href} href={href} className="hm-service">
              <I size={20} strokeWidth={1.5} aria-hidden="true" />
              <span><b>{title}</b><small>{text}</small></span>
              <ArrowUpRight className="go" size={18} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- FAQ (AEO: direct answers + FAQPage schema) ---------- */}
      <section className="hm-sec hm-wrap" aria-labelledby="faq">
        <div className="hm-faq-grid">
          <div className="hm-sec-head">
            <h2 id="faq" className="hm-h2">{h.faqTitle}</h2>
            <p className="hm-sub">{h.faqLead}</p>
          </div>
          <div className="hm-faq">
            {h.faq.map((f) => (
              <details key={f.q}>
                <summary>{f.q}<span aria-hidden="true">+</span></summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify([
            { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: h.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
            { '@context': 'https://schema.org', '@type': 'Organization', name: 'WAIMS', url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000', logo: '/icon.svg' },
          ]).replace(/</g, '\\u003c') }}
        />
      </section>

      {/* ---------- Closing CTA ---------- */}
      <section className="hm-wrap hm-sec">
        <div className="hm-final">
          <div className="hm-final-glow" aria-hidden="true" />
          <h2 className="hm-display sm">{h.ctaTitle}</h2>
          <p>{h.ctaLead}</p>
          <div className="hm-ctas center">
            <Link href="/register" className="hm-btn light">{h.ctaStart}<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /></Link>
            <Link href="/books?status=accepting_chapters" className="hm-btn ghost-light">{h.ctaContribute}</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
