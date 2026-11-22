import type { Metadata } from 'next';
import Link from 'next/link';
import { SERVICES } from '../../../content/services';
import { breadcrumbs, JsonLd, SITE_URL } from '../../../components/site/json-ld';
import {
  ArrowRight,
  CheckCircle2,
  Calendar,
  Scale,
  FileSpreadsheet,
  GraduationCap,
  Sparkles,
  BookOpen,
  Code,
  Layers,
} from 'lucide-react';

export const metadata: Metadata = {
  title: 'Publishing & Academic Advisory Services | WAIMS Academic Press',
  description:
    'Comprehensive academic publishing, legal IPR, NAAC accreditation consulting, tax compliance, and STEM education services.',
  alternates: { canonical: '/services' },
};

const SERVICE_ICONS: Record<string, React.ReactNode> = {
  'raw-to-fine': <Layers className="w-5 h-5 text-brand" />,
  'team-book': <BookOpen className="w-5 h-5 text-brand" />,
  'website-development': <Code className="w-5 h-5 text-brand" />,
  consultation: <Calendar className="w-5 h-5 text-brand" />,
  'legal-ipr': <Scale className="w-5 h-5 text-brand" />,
  'tax-gst': <FileSpreadsheet className="w-5 h-5 text-brand" />,
  accreditation: <GraduationCap className="w-5 h-5 text-brand" />,
  'kids-coding': <Sparkles className="w-5 h-5 text-amber-500" />,
  education: <GraduationCap className="w-5 h-5 text-brand" />,
};

export default function ServicesIndexPage() {
  return (
    <>
      <section className="pub-sec !pt-10" aria-labelledby="services-h">
        <span className="eyebrow">Academic & Publishing Directory</span>
        <h1
          id="services-h"
          className="mt-2 max-w-3xl text-[clamp(28px,3.8vw,44px)] font-bold tracking-tight text-ink"
        >
          Publishing Solutions, Institutional Advisory & Academic Services
        </h1>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-ink-2">
          End-to-end support for authors, universities, and research institutions.
          From manuscript editing and Qrate assessment to legal copyright filing, NAAC accreditation analytics, and young scholar STEM initiatives.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/book"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-white bg-brand hover:bg-brand-dark shadow-sm transition-colors text-sm"
          >
            <Calendar className="w-4 h-4" />
            Book a 1-on-1 Consultation Desk
          </Link>
          <Link
            href="/pricing"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-ink bg-surface border border-stone-200 hover:bg-stone-100 transition-colors text-sm"
          >
            Transparent Fee Schedule
          </Link>
        </div>
      </section>

      {/* Services Grid */}
      <section className="pub-sec !pt-0">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {SERVICES.map((srv) => (
            <article
              key={srv.slug}
              className="flex flex-col justify-between rounded-2xl bg-surface border border-stone-200/80 p-6 shadow-sm hover:border-stone-300 hover:shadow-md transition-all group"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-stone-100 flex items-center justify-center group-hover:scale-105 transition-transform">
                    {SERVICE_ICONS[srv.slug] || <Layers className="w-5 h-5 text-brand" />}
                  </div>
                  <span className="text-[11px] font-semibold text-brand px-2.5 py-0.5 rounded-full bg-brand/5 border border-brand/10">
                    WAIMS Certified
                  </span>
                </div>

                <div>
                  <h2 className="text-lg font-bold text-ink group-hover:text-brand transition-colors">
                    <Link href={`/services/${srv.slug}`}>{srv.name}</Link>
                  </h2>
                  <p className="mt-1 text-xs font-medium text-brand">{srv.tagline}</p>
                  <p className="mt-2 text-xs leading-relaxed text-ink-2 line-clamp-3">
                    {srv.summary}
                  </p>
                </div>

                {/* Key Inclusions Bullet Checklist */}
                <div className="pt-3 border-t border-stone-100 space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-ink-3">Includes</span>
                  <ul className="space-y-1">
                    {srv.includes.slice(0, 3).map((inc) => (
                      <li key={inc.title} className="flex items-center gap-2 text-xs text-ink-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate">{inc.title}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-6 mt-6 border-t border-stone-100 flex items-center gap-2">
                <Link
                  href={`/services/${srv.slug}`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-ink bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors"
                >
                  Details & FAQ
                </Link>
                <Link
                  href={srv.cta.href}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-dark rounded-lg transition-colors"
                >
                  {srv.cta.label}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'WAIMS Academic & Publishing Services',
            url: `${SITE_URL}/services`,
          },
          breadcrumbs([
            ['Home', '/'],
            ['Services', '/services'],
          ]),
        ]}
      />
    </>
  );
}
