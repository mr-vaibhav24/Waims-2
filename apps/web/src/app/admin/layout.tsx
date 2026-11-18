import { redirect } from 'next/navigation';
import { PanelShell } from '../../components/panel/panel-shell';
import { getPanelAccess } from '../../components/panel/guard';

// Session-dependent: never cache or pre-render panel pages.
export const dynamic = 'force-dynamic';

/** P1-T11: staff panel shell (dark sidebar, role-based menu, login guard). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const access = await getPanelAccess();
  if (access.redirectTo) redirect(access.redirectTo);
  return (
    <PanelShell nav={access.nav} user={{ name: access.user.name, role: access.user.role }} devPreview={access.devPreview}>
      {children}
    </PanelShell>
  );
}
