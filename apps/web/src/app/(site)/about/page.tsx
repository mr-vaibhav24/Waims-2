import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen, Languages, Users } from 'lucide-react';
import { breadcrumbs, JsonLd, SITE_URL } from '../../../components/site/json-ld';

export const metadata: Metadata = {
  title: 'About WAIMS',
  description: 'WAIMS is a publishing and launch platform for books, chapters, articles and research, with human-confirmed Qrate quality ratings, English and Hindi support, and open launches.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <>
      <section className="pub-sec !pt-10" aria-labelledby="about-h">
        <span className="eyebrow">About</span>
        <h1 id="about-h" className="mt-2 max-w-3xl text-[clamp(28px,3.8vw,44px)] font-bold tracking-tight text-ink">Publishing that is open, fair and readable by everyone</h1>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-ink-2">
          WAIMS helps authors, researchers and institutions write, review, publish and launch books and articles. Every work can earn a Qrate quality rating
          that a human assessor confirms, and readers can read, listen and cite in English and Hindi.
        </p>

        {/* Institutional Trust & Accreditation Badges */}
        <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4 pt-6 border-t border-stone-200">
          <div className="p-3 rounded-xl bg-surface border border-stone-200/80">
            <span className="block text-[11px] font-bold text-ink-3 uppercase tracking-wider">MSME / Udyam</span>
            <span className="text-xs font-semibold text-ink mt-0.5 block">Govt. of India Registered</span>
          </div>
          <div className="p-3 rounded-xl bg-surface border border-stone-200/80">
            <span className="block text-[11px] font-bold text-ink-3 uppercase tracking-wider">ISBN Agency</span>
            <span className="text-xs font-semibold text-ink mt-0.5 block">Raja Rammohun Roy Nat.</span>
          </div>
          <div className="p-3 rounded-xl bg-surface border border-stone-200/80">
            <span className="block text-[11px] font-bold text-ink-3 uppercase tracking-wider">ISSN Serials</span>
            <span className="text-xs font-semibold text-ink mt-0.5 block">ISSN National Centre India</span>
          </div>
          <div className="p-3 rounded-xl bg-surface border border-stone-200/80">
            <span className="block text-[11px] font-bold text-ink-3 uppercase tracking-wider">DOI Persistent IDs</span>
            <span className="text-xs font-semibold text-ink mt-0.5 block">CrossRef Indexed</span>
          </div>
        </div>
      </section>

      {/* Editorial Governance & Trust Principles */}
      <section className="pub-sec !pt-0" aria-labelledby="governance">
        <h2 id="governance" className="text-xl font-bold text-ink mb-4">Editorial Governance & Trust Principles</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/policies/editorial" className="p-4 rounded-xl bg-surface border border-stone-200/80 hover:border-brand/40 transition-all group">
            <h3 className="text-sm font-bold text-ink group-hover:text-brand">Editorial Integrity</h3>
            <p className="mt-1 text-xs text-ink-2 leading-relaxed">Automated similarity screening combined with human assessor sign-off.</p>
          </Link>
          <Link href="/policies/ethics" className="p-4 rounded-xl bg-surface border border-stone-200/80 hover:border-brand/40 transition-all group">
            <h3 className="text-sm font-bold text-ink group-hover:text-brand">COPE-Aligned Ethics</h3>
            <p className="mt-1 text-xs text-ink-2 leading-relaxed">Strict anti-plagiarism standards and transparent correction procedures.</p>
          </Link>
          <Link href="/policies/ai-use" className="p-4 rounded-xl bg-surface border border-stone-200/80 hover:border-brand/40 transition-all group">
            <h3 className="text-sm font-bold text-ink group-hover:text-brand">Zero Model Training</h3>
            <p className="mt-1 text-xs text-ink-2 leading-relaxed">Manuscripts are never used to train public or proprietary AI models.</p>
          </Link>
          <Link href="/policies/copyright" className="p-4 rounded-xl bg-surface border border-stone-200/80 hover:border-brand/40 transition-all group">
            <h3 className="text-sm font-bold text-ink group-hover:text-brand">100% Author Copyright</h3>
            <p className="mt-1 text-xs text-ink-2 leading-relaxed">Authors retain full underlying copyright and intellectual property rights.</p>
          </Link>
        </div>
      </section>
      <section className="pub-sec" aria-labelledby="what">
        <h2 id="what">What we do</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[[BookOpen, 'Write and publish', 'A full editor, editorial review and a publish flow, from first draft to launched book.', '/studio'],
            [Users, 'Team books', 'Themed books where many authors each contribute one chapter and launch together.', '/services/team-book'],
            [Languages, 'Built for India', 'English and Hindi throughout, with Indian payments and GST invoices.', '/pricing']].map(([I, t, d, href]) => {
            const Icon = I as typeof BookOpen;
            return (
              <Link key={t as string} href={href as string} className="p-card p-lift flex flex-col gap-2 text-inherit no-underline">
                <Icon size={20} className="text-accent" aria-hidden="true" />
                <h3 className="text-[15px] font-semibold text-ink">{t as string}</h3>
                <p className="flex-1 text-[13px] leading-relaxed text-ink-2">{d as string}</p>
                <span className="p-link">Learn more<ArrowRight size={14} aria-hidden="true" /></span>
              </Link>
            );
          })}
        </div>
      </section>
      <section className="pub-sec">
        <div className="relative overflow-hidden rounded-[18px] px-6 py-12 text-center text-white sm:px-12" style={{ background: 'var(--grad-announce)' }}>
          <h2 className="text-[clamp(22px,2.6vw,30px)] font-bold tracking-tight">Have a question?</h2>
          <p className="mx-auto mt-2 max-w-xl text-[15px] text-white/75">We read every message.</p>
          <div className="mt-6 flex justify-center"><Link href="/contact" className="pub-btn prim">Contact us<ArrowRight size={18} aria-hidden="true" /></Link></div>
        </div>
      </section>
      <JsonLd data={[{ '@context': 'https://schema.org', '@type': 'AboutPage', name: 'About WAIMS', url: `${SITE_URL}/about` }, breadcrumbs([['Home', '/'], ['About', '/about']])]} />
    </>
  );
}
