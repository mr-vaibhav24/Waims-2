'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, Menu, Search, X } from 'lucide-react';
import type { Locale, Messages } from '../../i18n/messages';

type NavKey = keyof Messages['nav'];
type MenuKey = keyof Messages['menu'];
const MENUS: { key: NavKey; items: { key: MenuKey; href: string }[] }[] = [
  { key: 'books', items: [
    { key: 'booksAll', href: '/books' }, { key: 'booksOpen', href: '/books?status=accepting_chapters' },
    { key: 'booksLaunched', href: '/books?status=published' }, { key: 'booksAudio', href: '/books' },
  ] },
  { key: 'articles', items: [{ key: 'articlesLatest', href: '/articles' }, { key: 'articlesTopics', href: '/articles/topics' }] },
  { key: 'research', items: [{ key: 'researchPapers', href: '/research' }, { key: 'researchQrate', href: '/qrate' }] },
  { key: 'whitepapers', items: [{ key: 'whitepapersAll', href: '/white-papers' }] },
  { key: 'services', items: [
    { key: 'servicesPublish', href: '/pricing' }, { key: 'servicesRawToFine', href: '/services/raw-to-fine' },
    { key: 'servicesWeb', href: '/services/website-development' }, { key: 'servicesConsult', href: '/services/consultation' },
  ] },
  { key: 'about', items: [{ key: 'aboutWaims', href: '/about' }, { key: 'aboutEvents', href: '/events' }, { key: 'aboutContact', href: '/contact' }] },
];

export function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 font-bold text-ink" aria-label="WAIMS 2.0 home">
      <span className="grid h-8 w-8 place-items-center rounded-[9px] text-sm text-white shadow-[inset_0_1px_0_rgba(255,255,255,.35)]" style={{ background: 'linear-gradient(120deg,#EC4899 0%,#F43F5E 40%,#F97316 100%)' }}>W</span>
      <span className="whitespace-nowrap text-[15px] tracking-tight">WAIMS 2.0</span>
    </Link>
  );
}

function LanguageSwitch({ locale, label }: { locale: Locale; label: string }) {
  const path = usePathname() || '/';
  const other: Locale = locale === 'en' ? 'hi' : 'en';
  return (
    <a
      href={`/api/locale?l=${other}&next=${encodeURIComponent(path)}`}
      className="p-btn plain"
      aria-label={`${label}: ${other === 'hi' ? 'हिन्दी' : 'English'}`}
      lang={other}
      hrefLang={other}
    >
      {other === 'hi' ? 'हिन्दी' : 'English'}
    </a>
  );
}

export function SiteHeader({
  t,
  locale,
  user,
}: {
  t: Messages;
  locale: Locale;
  user?: { id: string; name: string; role: string } | null;
}) {
  const [open, setOpen] = React.useState<NavKey | null>(null);
  const [mobile, setMobile] = React.useState(false);
  const navRef = React.useRef<HTMLElement>(null);
  const pathname = usePathname();

  React.useEffect(() => { setOpen(null); setMobile(false); }, [pathname]);
  React.useEffect(() => {
    const onDown = (e: MouseEvent) => { if (!navRef.current?.contains(e.target as Node)) setOpen(null); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(null); setMobile(false); } };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-[color-mix(in_srgb,var(--p-surface)_92%,transparent)] backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Logo />

        <nav ref={navRef} aria-label="Main" className="hidden flex-1 xl:block">
          <ul className="flex items-center gap-0.5">
            {MENUS.map((m) => {
              const isOpen = open === m.key;
              const panelId = `mega-${m.key}`;
              return (
                <li key={m.key} className="relative">
                  <button
                    type="button"
                    className="p-btn plain"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpen(isOpen ? null : m.key)}
                  >
                    {t.nav[m.key]}
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </button>
                  <div id={panelId} hidden={!isOpen} className="p-dd-menu absolute left-0 top-[calc(100%+6px)] min-w-[240px]" style={{ opacity: 1, transform: 'none', pointerEvents: 'auto' }}>
                    <ul>
                      {m.items.map((it) => (
                        <li key={it.key}>
                          <Link href={it.href} className="p-dd-opt" onClick={() => setOpen(null)}>{t.menu[it.key]}</Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <Link href="/search" className="p-icon-btn" aria-label={t.search} title={t.search}>
            <Search className="h-4 w-4" aria-hidden="true" />
          </Link>
          <LanguageSwitch locale={locale} label={t.language} />
          {user ? (
            <>
              <Link
                href={user.role === 'admin' || user.role === 'super_admin' ? '/admin' : '/studio'}
                className="p-btn primary hidden whitespace-nowrap sm:inline-flex"
              >
                {user.role === 'admin' || user.role === 'super_admin' ? 'Admin Panel' : 'Studio'}
              </Link>
              <a href="/api/auth/logout" className="p-btn plain hidden whitespace-nowrap text-xs sm:inline-flex">
                Sign out
              </a>
            </>
          ) : (
            <>
              <Link href="/login" className="p-btn hidden whitespace-nowrap sm:inline-flex">{t.signIn}</Link>
              <Link href="/register" className="p-btn primary hidden whitespace-nowrap sm:inline-flex">{t.join}</Link>
            </>
          )}
          <button type="button" className="p-icon-btn xl:hidden" aria-label={mobile ? t.menuClose : t.menuOpen} aria-expanded={mobile} aria-controls="mobile-nav" onClick={() => setMobile((v) => !v)}>
            {mobile ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobile && (
        <nav id="mobile-nav" aria-label="Main" className="border-t border-border bg-surface px-4 pb-4 xl:hidden">
          {MENUS.map((m) => (
            <details key={m.key} className="border-b border-border py-1">
              <summary className="flex h-10 cursor-pointer list-none items-center justify-between text-[14px] font-[550] text-ink">
                {t.nav[m.key]} <ChevronDown className="h-4 w-4 text-ink-2" aria-hidden="true" />
              </summary>
              <ul className="pb-2">
                {m.items.map((it) => (
                  <li key={it.key}><Link href={it.href} className="block rounded-[8px] px-2 py-2 text-[13px] text-ink-2 hover:bg-hover hover:text-ink">{t.menu[it.key]}</Link></li>
                ))}
              </ul>
            </details>
          ))}
          <div className="mt-3 flex gap-2">
            {user ? (
              <>
                <Link
                  href={user.role === 'admin' || user.role === 'super_admin' ? '/admin' : '/studio'}
                  className="p-btn primary flex-1 text-center"
                >
                  {user.role === 'admin' || user.role === 'super_admin' ? 'Admin Panel' : 'Studio'}
                </Link>
                <a href="/api/auth/logout" className="p-btn flex-1 text-center">
                  Sign out
                </a>
              </>
            ) : (
              <>
                <Link href="/login" className="p-btn flex-1">{t.signIn}</Link>
                <Link href="/register" className="p-btn primary flex-1">{t.join}</Link>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
