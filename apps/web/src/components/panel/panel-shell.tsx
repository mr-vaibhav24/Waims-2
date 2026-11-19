'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Award, CalendarDays,
  Book, Building2, Home, Inbox, KeyRound, Mail, Languages, LogOut, Menu, PanelLeft, ScrollText, Settings, Shield, Star, Users, Wallet,
} from 'lucide-react';
import type { NavGroup, NavIcon } from './nav';

const ICONS: Record<NavIcon, React.ComponentType<{ className?: string; size?: number; strokeWidth?: number }>> = {
  home: Home, inbox: Inbox, book: Book, shield: Shield, languages: Languages, star: Star,
  building: Building2, users: Users, wallet: Wallet, award: Award, calendar: CalendarDays, scroll: ScrollText, settings: Settings, key: KeyRound, mail: Mail,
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
 * http://localhost:4321/admin/dev/design/.
 */
export function PanelShell({ nav, user, devPreview, children, area = 'Panel', devNote = 'Dev preview: no login on this machine, so you see the panel as Super Admin. In production every panel page needs a signed-in staff account.' }: { nav: NavGroup[]; user: PanelUser; devPreview: boolean; children: React.ReactNode; area?: string; devNote?: string }) {
  const path = usePathname() || '/admin';
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    try { setCollapsed(localStorage.getItem('waims_panel_collapsed') === '1'); } catch { /* storage blocked */ }
  }, []);
  React.useEffect(() => setMobileOpen(false), [path]);
  const toggle = () => setCollapsed((c) => {
    try { localStorage.setItem('waims_panel_collapsed', c ? '0' : '1'); } catch { /* ignore */ }
    return !c;
  });

  const isOn = (href: string) => (href === '/admin' ? path === '/admin' : path === href || path.startsWith(href + '/'));
  const current = nav.flatMap((g) => g.items).filter((i) => isOn(i.href)).sort((a, b) => b.href.length - a.href.length)[0];
  const initials = user.name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="panel fixed inset-0 overflow-hidden bg-[var(--p-frame)] text-[13px] max-[900px]:overflow-auto">
      <div className={`p-shell${collapsed ? ' collapsed' : ''}`}>
        <aside className={`p-side${mobileOpen ? ' open' : ''}`} aria-label="Panel navigation">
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

        {mobileOpen && <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 bg-black/40 min-[901px]:hidden" onClick={() => setMobileOpen(false)} />}

        <div className="p-sheet">
          <header className="p-bar-top">
            <div className="p-crumb">
              <button type="button" className="p-icon-btn min-[901px]:hidden" aria-label="Open menu" onClick={() => setMobileOpen(true)}>
                <Menu size={18} strokeWidth={1.75} />
              </button>
              <span>{area}</span><span aria-hidden="true">/</span><b>{current?.label ?? 'Dashboard'}</b>
            </div>
            <Link href="/" className="p-btn">View site</Link>
          </header>
          {devPreview && (
            <div className="mx-auto mt-3 max-w-[1200px] px-7">
              <p className="rounded-[10px] bg-warn-bg px-3 py-2 text-[12.5px] text-warn">
                {devNote}
              </p>
            </div>
          )}
          <main className="p-main"><div className="p-page">{children}</div></main>
        </div>
      </div>
    </div>
  );
}
