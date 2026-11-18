import type { Metadata } from 'next';
import { Caveat, Indie_Flower, Kalam } from 'next/font/google';
import { redirect } from 'next/navigation';
import { PanelShell } from '../../components/panel/panel-shell';
import { getStudioAccess, STUDIO_NAV } from '../../components/studio/guard';

const hand = Caveat({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-hand', display: 'swap' });
// Kalam covers Devanagari too (Hindi handwriting); all three fonts are OFL
const hand2 = Kalam({ subsets: ['latin', 'devanagari'], weight: ['300', '400'], variable: '--font-hand2', display: 'swap' });
const hand3 = Indie_Flower({ subsets: ['latin'], weight: '400', variable: '--font-hand3', display: 'swap' });

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Author studio', robots: { index: false, follow: false } };

/** Author studio: same shell as the staff panel (style guide), author menu. */
export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const a = await getStudioAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  return <div className={`${hand.variable} ${hand2.variable} ${hand3.variable}`}><PanelShell nav={STUDIO_NAV} user={{ name: a.user.name, role: a.user.role }} devPreview={a.devPreview} area="Studio" devNote="Dev preview: no login on this machine, so you see the studio as a sample author. Drafts sync to this dev server and reset when it restarts.">{children}</PanelShell></div>;
}
