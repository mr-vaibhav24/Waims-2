import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, Eye, Headphones, Keyboard, Monitor, ShieldCheck } from 'lucide-react';
import { breadcrumbs, JsonLd, SITE_URL } from '../../../components/site/json-ld';

export const metadata: Metadata = {
  title: 'Accessibility Statement (WCAG 2.2 AA) · WAIMS',
  description:
    'WAIMS accessibility commitment, WCAG 2.2 Level AA conformance status, assistive technology support, keyboard navigation, and reporting instructions.',
  alternates: { canonical: '/accessibility' },
};

export default function AccessibilityStatementPage() {
  const commitments = [
    {
      title: 'Perceivable (WCAG 2.2 Principle 1)',
      icon: Eye,
      points: [
        'High contrast editorial color tokens (#0B192C ink on #FDFBF7 paper) exceeding the 4.5:1 minimum contrast ratio for standard body text.',
        'Accessible single-column reflow mode in the flip-book reader (WCAG 1.4.10) supporting 400% zoom without horizontal scrolling.',
        'Audio narration and read-along speech synthesis with word-level synchronized highlights.',
        'Transcripts and timestamped chapter markers for all broadcast video recordings.',
      ],
    },
    {
      title: 'Operable (WCAG 2.2 Principle 2)',
      icon: Keyboard,
      points: [
        'Full keyboard navigation across every workflow: writing, reviewing, publishing, browsing, reading, and purchasing.',
        'Visible, high-contrast focus rings (2px solid #2563EB with 2px offset) across interactive elements.',
        'Skip-to-content mechanism allowing immediate bypass of navigation menus.',
        'Full respect for prefers-reduced-motion: 3D page turn transforms and shine animations gracefully disabled.',
      ],
    },
    {
      title: 'Understandable (WCAG 2.2 Principle 3)',
      icon: Monitor,
      points: [
        'Clear semantic language tags: Hindi content explicitly tagged with lang="hi" for accurate screen reader voice switching.',
        'Predictable, consistent navigation structures and clearly labeled error states in all forms and editorial desk actions.',
        'Plain-language policy summaries accompanying all legal terms and publishing agreements.',
      ],
    },
    {
      title: 'Robust (WCAG 2.2 Principle 4)',
      icon: ShieldCheck,
      points: [
        'Valid semantic HTML5 elements (main, nav, article, section, header, footer) and ARIA 1.2 roles.',
        'Compatibility tested with NVDA, VoiceOver (macOS/iOS), TalkBack (Android), and JAWS.',
        'Fail-safe client degradation ensuring reading and basic site browsing work even when JavaScript or network is constrained.',
      ],
    },
  ];

  return (
    <>
      <JsonLd
        data={breadcrumbs([
          ['Home', SITE_URL],
          ['Accessibility Statement', `${SITE_URL}/accessibility`],
        ])}
      />

      <section className="pub-sec !pt-10" aria-labelledby="a11y-h">
        <span className="eyebrow">Accessibility & Inclusion</span>
        <h1 id="a11y-h" className="mt-2 max-w-3xl text-[clamp(28px,3.8vw,44px)] font-bold tracking-tight text-ink">
          Accessibility Statement
        </h1>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-ink-2">
          WAIMS is dedicated to ensuring that scholarly publishing, research dissemination, and creative writing are universally accessible to
          all scholars, students, authors, and readers, including individuals with visual, auditory, motor, or cognitive disabilities.
        </p>

        {/* Conformance Badge */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200">
            <CheckCircle2 size={14} className="text-emerald-600" aria-hidden="true" />
            Conformance Status: WCAG 2.2 Level AA
          </span>
          <span className="text-xs text-ink-3">Last evaluated: November 2026 · Target standard: W3C WCAG 2.2 AA</span>
        </div>

        {/* Grid of 4 Principles */}
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {commitments.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.title} className="rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent">
                    <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <h2 className="text-[17px] font-semibold text-ink">{c.title}</h2>
                </div>
                <ul className="mt-4 space-y-2.5">
                  {c.points.map((pt, i) => (
                    <li key={i} className="flex items-start gap-2 text-[13.5px] leading-relaxed text-ink-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Assistive Features Highlight */}
        <div className="mt-10 rounded-2xl border border-stone-200/80 bg-[#FAF8F5] p-6 md:p-8">
          <h2 className="text-[20px] font-bold text-ink">Key Accessibility Features in WAIMS 2.0</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-3">
            <div className="space-y-2">
              <div className="flex items-center gap-2 font-semibold text-ink text-[15px]">
                <Headphones size={18} className="text-accent" aria-hidden="true" />
                Speech & Audio
              </div>
              <p className="text-[13px] text-ink-2 leading-relaxed">
                Integrated browser speech synthesis and high-definition neural audio editions for hands-free listening and auditory proofreading.
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 font-semibold text-ink text-[15px]">
                <Keyboard size={18} className="text-accent" aria-hidden="true" />
                Keyboard Shortcuts
              </div>
              <p className="text-[13px] text-ink-2 leading-relaxed">
                Use Arrow Left / Right to flip pages, Home / End for cover and backmatter, / for instant search, and Escape to dismiss drawers.
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 font-semibold text-ink text-[15px]">
                <Eye size={18} className="text-accent" aria-hidden="true" />
                Custom Typography
              </div>
              <p className="text-[13px] text-ink-2 leading-relaxed">
                Reader zoom scaling from 100% to 160% with instant single-column reflow for low-vision readers and dyslexia-friendly contrast.
              </p>
            </div>
          </div>
        </div>

        {/* Feedback & Grievance */}
        <div className="mt-10 rounded-2xl border border-stone-200/80 bg-white p-6 shadow-sm">
          <h2 className="text-[18px] font-semibold text-ink">Feedback & Accessibility Contact</h2>
          <p className="mt-2 text-[14px] text-ink-2 leading-relaxed">
            If you experience any accessibility barrier on WAIMS, or require scholarly content in an alternative format (such as embossed Braille, DAISY, or large-print PDF), please reach out to our accessibility coordinator:
          </p>
          <div className="mt-4 flex flex-wrap gap-4 text-[13.5px]">
            <a href="mailto:accessibility@waims.org" className="p-link font-medium">
              accessibility@waims.org
            </a>
            <span className="text-ink-3">·</span>
            <Link href="/contact" className="p-link font-medium">
              Grievance Helpdesk
            </Link>
          </div>
          <p className="mt-3 text-[12px] text-ink-3">
            In accordance with India’s Rights of Persons with Disabilities (RPwD) Act, 2016 and W3C Web Content Accessibility Guidelines. Response turnaround: within 48 business hours.
          </p>
        </div>
      </section>
    </>
  );
}
