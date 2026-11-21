import { notFound, redirect } from 'next/navigation';
import { can } from '@waims/types';
import { getPanelAccess } from '../../../components/panel/guard';
import { DevFrame } from '../../../components/panel/dev-frame';

/* Design system (style guide) inside the admin panel: design-system/index.html shown in the content area,
   without its own sidebar. Super Admin only; dev only. */
export const metadata = { title: 'Design system · WAIMS Admin' };

export default async function AdminDesignSystem() {
  const a = await getPanelAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  if (!can({ id: a.user.id, role: a.user.role }, 'admin.roles.manage') || process.env.NODE_ENV === 'production') notFound();
  return <DevFrame base="/admin/dev/design" title="Design system" />;
}
