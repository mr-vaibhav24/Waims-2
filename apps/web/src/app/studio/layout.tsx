import type { Metadata } from 'next';
import { Caveat } from 'next/font/google';
import { redirect } from 'next/navigation';
import { PanelShell } from '../../components/panel/panel-shell';
import { getStudioAccess, STUDIO_NAV } from '../../components/studio/guard';

const hand = Caveat({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-hand', display: 'swap' });

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Author studio', robots: { index: false, follow: false } };

/** Author studio: same shell as the staff panel (style guide), author menu. */
export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const a = await getStudioAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  return <div className={hand.variable}><PanelShell nav={STUDIO_NAV} user={{ name: a.user.name, role: a.user.role }} devPreview={a.devPreview} area="Studio" devNote="Dev preview: no login on this machine, so you see the studio as a sample author. Drafts are saved in this browser only.">{children}</PanelShell></div>;
}
