import Link from 'next/link';
import { BadgeCheck, ShieldCheck, Sparkles } from 'lucide-react';
import type { Messages } from '../../i18n/messages';
import { CookieSettingsButton } from './consent-banner';

/** Dark navy footer: sitemap, trust badges, policies. Server component. */
export function SiteFooter({ t }: { t: Messages }) {
  const cols: { title: string; links: { label: string; href: string }[] }[] = [
    { title: t.footer.explore, links: [
      { label: t.nav.books, href: '/books' }, { label: t.nav.articles, href: '/articles' },
      { label: t.nav.research, href: '/research' }, { label: t.nav.whitepapers, href: '/white-papers' },
    ] },
    { title: t.footer.authors, links: [
      { label: t.menu.servicesPublish, href: '/pricing' }, { label: t.footer.pricing, href: '/pricing' },
      { label: t.menu.servicesRawToFine, href: '/services/raw-to-fine' }, { label: t.menu.servicesConsult, href: '/services/consultation' },
    ] },
    { title: t.footer.company, links: [
      { label: t.menu.aboutWaims, href: '/about' }, { label: t.menu.aboutEvents, href: '/events' },
      { label: t.menu.researchQrate, href: '/qrate' }, { label: t.menu.aboutContact, href: '/contact' },
    ] },
    { title: t.footer.policies, links: [
      { label: t.footer.privacy, href: '/policies/privacy' },
      { label: t.footer.terms, href: '/policies/terms' },
      { label: 'Accessibility', href: '/accessibility' },
      { label: 'Data Rights & Erasure', href: '/policies/privacy#rights' },
      { label: 'Publication Ethics', href: '/policies/ethics' },
      { label: t.footer.refunds, href: '/policies/refunds' },
      { label: t.footer.editorial, href: '/policies/editorial' },
    ] },
  ];
  const trust = [
    { icon: BadgeCheck, text: t.footer.trust1 },
    { icon: Sparkles, text: t.footer.trust2 },
    { icon: ShieldCheck, text: t.footer.trust3 },
  ];
  return (
    <footer className="mt-16 text-[#D4D4D8]" style={{ background: 'var(--grad-footer)' }}>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div className="flex flex-col gap-3">
            <span className="inline-flex items-center gap-2 font-bold text-white">
              <span className="grid h-8 w-8 place-items-center rounded-[9px] text-sm text-white" style={{ background: 'linear-gradient(120deg,#EC4899 0%,#F43F5E 40%,#F97316 100%)' }}>W</span>
              WAIMS 2.0
            </span>
            <p className="max-w-xs text-[13px] leading-relaxed text-[#A1A1AA]">{t.footer.tagline}</p>
          </div>
          {cols.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <h2 className="mb-3 text-[12px] font-semibold uppercase tracking-wide text-white">{c.title}</h2>
              <ul className="flex flex-col gap-2">
                {c.links.map((l) => (
                  <li key={l.href + l.label}><Link href={l.href} className="text-[13px] text-[#A1A1AA] hover:text-white">{l.label}</Link></li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-t border-white/10 pt-6">
          {trust.map(({ icon: Icon, text }) => (
            <li key={text} className="inline-flex items-center gap-2 text-[12.5px] text-[#D4D4D8]">
              <Icon className="h-4 w-4 text-[#93B4FD]" aria-hidden="true" /> {text}
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12px] text-[#71717A]">© {new Date().getFullYear()} WAIMS. {t.footer.rights}</p>
          <CookieSettingsButton label={t.consent.settings} />
        </div>
      </div>
    </footer>
  );
}
