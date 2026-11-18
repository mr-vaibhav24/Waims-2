import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Scale, ShieldCheck, UserCheck } from 'lucide-react';
import { STANDARD_QRATE_DIMENSIONS } from '@waims/db';
import { breadcrumbs, faqPage, JsonLd } from '../../../components/site/json-ld';

export const metadata: Metadata = {
  title: 'What is Qrate? Quality rating for books and research',
  description: 'Qrate is the WAIMS quality rating: an AI draft checked and confirmed by a human assessor across research depth, originality, impact and more. Payment never affects a score.',
  alternates: { canonical: '/qrate' },
};

const FAQ = [
  { q: 'What is Qrate?', a: 'Qrate is a quality rating for books, chapters and articles on WAIMS. An AI prepares a draft score per dimension with evidence, and a trained human assessor checks, adjusts and confirms it.' },
  { q: 'Can I pay for a better Qrate?', a: 'No. Qrate is independent of payment by design; buying a service never changes a score.' },
  { q: 'Is the review blind?', a: 'Yes. Assessors do not see the author identity while scoring.' },
  { q: 'Can I appeal a score?', a: 'Yes. Authors can file an appeal on a confirmed Qrate; it is reviewed by a different assessor.' },
  { q: 'What do the grade bands mean?', a: 'Scores from 0 to 100 map to bands from B to A+++. Each dimension shows its own score, so readers see strengths, not just one number.' },
];

export default function QratePage() {
  const dims = Object.values(STANDARD_QRATE_DIMENSIONS);
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <div className="show !px-5 !py-12 sm:!px-10 sm:!py-16">
          <span className="blob b1" aria-hidden="true" /><span className="blob b3" aria-hidden="true" />
          <span className="eyebrow">Qrate</span>
          <h1 className="!text-[clamp(28px,4vw,44px)]">A quality rating you can trust</h1>
          <p>AI drafts the score with evidence. A human assessor confirms it. Money never changes it.</p>
          <div className="relative flex flex-wrap justify-center gap-3">
            <Link href="/books" className="pub-btn prim">Browse rated books<ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" /></Link>
          </div>
        </div>
      </section>

      <section className="pub-sec" aria-labelledby="principles">
        <h2 id="principles">How Qrate stays fair</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[[UserCheck, 'Human confirmed', 'Every published score is checked by an assessor, who must write a note for any large change.'], [ShieldCheck, 'Blind review', 'Assessors score the work, not the name: author identity is hidden.'], [Scale, 'Independent of payment', 'No plan or service can buy a score. This rule is enforced in the system itself.']].map(([I, t, d]) => {
            const Icon = I as typeof Scale;
            return <div key={t as string} className="p-card p-lift"><Icon size={20} className="text-accent" aria-hidden="true" /><h3 className="mt-2 text-[15px] font-semibold text-ink">{t as string}</h3><p className="mt-1 text-[13px] leading-relaxed text-ink-2">{d as string}</p></div>;
          })}
        </div>
      </section>

      <section className="pub-sec" aria-labelledby="dims">
        <h2 id="dims">What Qrate measures</h2>
        <p className="lead">Each dimension is scored from 0 to 100 and weighted; lenses that do not apply to a work can be marked not applicable.</p>
        <div className="p-card solid !p-0 overflow-x-auto">
          <table className="p-table">
            <thead><tr><th>Dimension</th><th>What it looks at</th><th className="text-right">Weight</th></tr></thead>
            <tbody>{dims.map((d) => <tr key={d.key}><td className="font-semibold text-ink">{d.name}</td><td className="text-ink-2">{d.description}</td><td className="text-right tabular-nums">{d.defaultWeight}%</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="pub-sec" aria-labelledby="faq">
        <h2 id="faq">Questions about Qrate</h2>
        <div className="grid gap-3 lg:grid-cols-2">
          {FAQ.map((f) => (
            <details key={f.q} className="p-card p-faq group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14.5px] font-semibold text-ink">{f.q}
                <span className="grid h-7 w-7 flex-none place-items-center rounded-[8px] bg-accent-soft text-accent transition-transform duration-base group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="mt-3 text-[13.5px] leading-relaxed text-ink-2">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
      <JsonLd data={[faqPage(FAQ), breadcrumbs([['Home', '/'], ['Qrate', '/qrate']])]} />
    </>
  );
}
