import { notFound, redirect } from 'next/navigation';
import { can } from '@waims/types';
import { getPanelAccess } from '../../../components/panel/guard';
import { DevFrame } from '../../../components/panel/dev-frame';

/* Roadmap inside the admin panel: the existing roadmap page (/admin/dev/roadmap) shown in the content area,
   without its own sidebar. Super Admin only; available while the roadmap files are on this server (dev). */
export const metadata = { title: 'Roadmap · WAIMS Admin' };

export default async function AdminRoadmap() {
  const a = await getPanelAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  if (!can({ id: a.user.id, role: a.user.role }, 'admin.roles.manage') || process.env.NODE_ENV === 'production') notFound();
  return <DevFrame base="/admin/dev/roadmap" title="Roadmap" />;
}
