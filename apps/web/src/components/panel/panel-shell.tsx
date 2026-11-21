'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Award, CalendarDays,
  Book, Building2, Home, Inbox, KeyRound, Mail, Languages, LogOut, Menu, PanelLeft, ScrollText, Settings, Shield, Star, Users, Wallet, BarChart3, Palette, ChevronDown } from 'lucide-react';
import type { NavGroup, NavIcon } from './nav';

const ICONS: Record<NavIcon, React.ComponentType<{ className?: string; size?: number; strokeWidth?: number }>> = {
  home: Home, inbox: Inbox, book: Book, shield: Shield, languages: Languages, star: Star,
  building: Building2, users: Users, wallet: Wallet, chart: BarChart3, palette: Palette, award: Award, calendar: CalendarDays, scroll: ScrollText, settings: Settings, key: KeyRound, mail: Mail,
};

const ROLE_LABEL: Record<string, string> = {
  super_admin: 'Super Admin', admin: 'WAIMS Admin', proofreader: 'Proofreader', qrate_assessor: 'Qrate assessor',
  broadcast_media: 'Broadcast team', institution_admin: 'Institution admin', institution_member: 'Institution member',
  author: 'Author', reader: 'Reader',
};

export interface PanelUser { name: string; role: string }

/**
 * Panel shell from the style guide (dark sidebar + rounded inset sheet). Uses the style guide's own
 * classes: .panel .p-shell .p-side .p-item .p-sheet .p-bar-top .p-main, so it always matches
 * http://localhost:3000/admin/dev/design.
 */
export function PanelShell({ nav, user, devPreview, children, area = 'Panel', devNote = 'Dev preview: no login on this machine, so you see the panel as Super Admin. In production every panel page needs a signed-in staff account.' }: { nav: NavGroup[]; user: PanelUser; devPreview: boolean; children: React.ReactNode; area?: string; devNote?: string }) {
  const path = usePathname() || '/admin';
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    try { setCollapsed(localStorage.getItem('waims_panel_collapsed') === '1'); } catch { /* storage blocked */ }
  }, []);
  React.useEffect(() => setMobileOpen(false), [path]);
  // Sub-menus (Roadmap, Design system): open on click, close on any click outside them (or into the page frame)
  const [openSub, setOpenSub] = React.useState<string | null>(null);
  const [hash, setHash] = React.useState('');
  React.useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    onHash();
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [path]);
  React.useEffect(() => {
    if (!openSub) return;
    const outside = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.(`[data-sub="${openSub}"]`)) setOpenSub(null); };
    const blur = () => setTimeout(() => { if (document.activeElement?.tagName === 'IFRAME') setOpenSub(null); }, 0);
    document.addEventListener('pointerdown', outside);
    window.addEventListener('blur', blur);
    return () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('blur', blur); };
  }, [openSub]);
  // Roadmap and Design system fill the whole sheet (their own top bar), like the standalone pages
  const immersive = /^\/admin\/(roadmap|design-system)(\/|$)/.test(path);
  // Mobile menu = modal drawer: focus moves in, Tab stays inside, Escape closes and returns focus (WCAG 2.1.2, 2.4.3)
  const sideRef = React.useRef<HTMLElement>(null);
  const menuBtnRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (!mobileOpen) return;
    const side = sideRef.current;
    const focusables = () => Array.from(side?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,[tabindex]:not([tabindex="-1"])') ?? []).filter((el) => el.offsetParent !== null);
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setMobileOpen(false); menuBtnRef.current?.focus(); return; }
      if (e.key !== 'Tab') return;
      const f = focusables(); if (!f.length) return;
      const first = f[0]!, last = f[f.length - 1]!;
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);
  const toggle = () => setCollapsed((c) => {
    try { localStorage.setItem('waims_panel_collapsed', c ? '0' : '1'); } catch { /* ignore */ }
    return !c;
  });

  const isOn = (href: string) => (href === '/admin' ? path === '/admin' : path === href || path.startsWith(href + '/'));
  const current = nav.flatMap((g) => g.items).filter((i) => isOn(i.href)).sort((a, b) => b.href.length - a.href.length)[0];
  const initials = user.name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="panel fixed inset-0 overflow-hidden bg-[var(--p-frame)] text-[13px] max-[900px]:overflow-auto">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] p-btn primary">Skip to main content</a>
      <div className={`p-shell${collapsed ? ' collapsed' : ''}`}>
        <aside ref={sideRef} id="panel-nav" className={`p-side${mobileOpen ? ' open' : ''}`} aria-label="Panel navigation" {...(mobileOpen ? { role: 'dialog', 'aria-modal': true } : {})}>
          <div className="p-side-top">
            <Link href="/admin" className="p-logo" aria-label="WAIMS 2.0 panel home">
              <span className="mark">W</span>
              <span className="lbl">WAIMS 2.0</span>
            </Link>
            <button type="button" className="p-side-btn" onClick={toggle} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand' : 'Collapse'}>
              <PanelLeft size={18} strokeWidth={1.75} />
            </button>
          </div>

          <nav className="flex flex-col gap-0.5 overflow-y-auto">
            {nav.map((g, gi) => (
              <div key={g.title ?? gi} className="flex flex-col gap-0.5">
                {g.title && <div className="grp">{g.title}</div>}
                {g.items.map((it) => {
                  const Icon = ICONS[it.icon];
                  const on = current?.href === it.href;
                  if (it.children?.length) {
                    const open = openSub === it.href;
                    return (
                      <div key={it.href} data-sub={it.href} className="flex flex-col gap-0.5">
                        <Link href={it.href} className={`p-item${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined} aria-expanded={open} title={collapsed ? it.label : undefined}
                          onClick={() => setOpenSub((s) => (s === it.href && on ? null : it.href))}>
                          <Icon className="wi" size={18} strokeWidth={1.75} />
                          <span className="lbl">{it.label}</span>
                          <ChevronDown aria-hidden="true" size={14} className={`lbl ml-auto opacity-60 transition-transform ${open ? 'rotate-180' : ''}`} />
                        </Link>
                        {open && !collapsed && it.children.map((c) => (
                          <a key={c.href} href={c.href} className={`p-sub${on && hash && c.href.endsWith(hash) ? ' on' : ''}`}>{c.label}</a>
                        ))}
                      </div>
                    );
                  }
                  return (
                    <Link key={it.href} href={it.href} className={`p-item${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined} title={collapsed ? it.label : undefined}>
                      <Icon className="wi" size={18} strokeWidth={1.75} />
                      <span className="lbl">{it.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="p-side-foot">
            {devPreview && <span className="env px-3 pb-1"><span className="dot" />Dev preview</span>}
            <div className="p-user">
              <span className="av">{initials}</span>
              <span className="grow lbl">{user.name}<span className="block text-[11px] font-[450] text-[var(--p-side-muted)]">{ROLE_LABEL[user.role] ?? user.role}</span></span>
            </div>
            <form action="/api/auth/logout" method="post">
              <button type="submit" className="p-item"><LogOut className="wi" size={18} strokeWidth={1.75} /><span className="lbl">Log out</span></button>
            </form>
          </div>
        </aside>

        {mobileOpen && <button type="button" tabIndex={-1} aria-label="Close menu" className="fixed inset-0 z-30 bg-black/40 min-[901px]:hidden" onClick={() => setMobileOpen(false)} />}

        <div className="p-sheet">
          <header className={`p-bar-top${immersive ? ' min-[901px]:hidden' : ''}`}>
            <div className="p-crumb">
              <button ref={menuBtnRef} type="button" className="p-icon-btn min-[901px]:hidden max-[900px]:!h-11 max-[900px]:!w-11" aria-label="Open menu" aria-expanded={mobileOpen} aria-controls="panel-nav" onClick={() => setMobileOpen(true)}>
                <Menu size={18} strokeWidth={1.75} />
              </button>
              <span>{area}</span><span aria-hidden="true">/</span><b>{current?.label ?? 'Dashboard'}</b>
            </div>
            <Link href="/" className="p-btn">View site</Link>
          </header>
          {devPreview && !immersive && (
            <div className="mx-auto mt-3 max-w-[1200px] px-7">
              <p className="rounded-[10px] bg-warn-bg px-3 py-2 text-[12.5px] text-warn">
                {devNote}
              </p>
            </div>
          )}
          <main id="main-content" tabIndex={-1} className={immersive ? 'h-full focus:outline-none' : 'p-main focus:outline-none'}>{immersive ? children : <div className="p-page">{children}</div>}</main>
        </div>
      </div>
    </div>
  );
}
