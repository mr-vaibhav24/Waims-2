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
