import { cookies } from 'next/headers';
import { AnnouncementBar } from '../../components/site/announcement-bar';
import { ConsentBanner } from '../../components/site/consent-banner';
import { SiteFooter } from '../../components/site/site-footer';
import { SiteHeader } from '../../components/site/site-header';
import { getMessages } from '../../i18n/server';
import { defaultAuthEngine, defaultSiteSettingsStore } from '@waims/db';

/*
 * P1-T05: public website shell (announcement bar, header + mega menu, footer, en/hi).
 * Every public page goes inside the (site) route group. Look and feel come only from the
 * style guide (http://localhost:3000/admin/dev/design): design-system/tokens.css + panel.css.
 */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { locale, t } = await getMessages();
  const token = (await cookies()).get('waims_session')?.value;
  const session = token ? defaultAuthEngine.validateSession(token) : null;
  const user = session ? { id: session.user.id, name: session.user.name, role: session.user.role } : null;

  // Announcement bar: admin setting from /admin/settings once saved; until then the default message
  const bar = defaultSiteSettingsStore.get();
  const custom = bar.updatedBy ? bar.announcementBar : null;
  return (
    <div lang={locale} className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 p-btn">{t.skip}</a>
      {custom
        ? custom.enabled && custom.text && <AnnouncementBar text={custom.text} cta={custom.href ? t.announceCta : ''} href={custom.href ?? '#'} dismissLabel={t.dismiss} />
        : <AnnouncementBar text={t.announce} cta={t.announceCta} href="/books?status=accepting_chapters" dismissLabel={t.dismiss} />}
      <SiteHeader t={t} locale={locale} user={user} />
      <main id="main" className="flex-1">{children}</main>
      <SiteFooter t={t} />
      <ConsentBanner t={t.consent} />
    </div>
  );
}
