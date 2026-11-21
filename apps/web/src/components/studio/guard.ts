import { cookies, headers } from 'next/headers';
import { defaultAuthEngine } from '@waims/db';
import type { UserRole } from '@waims/types';
import type { NavGroup } from '../panel/nav';

/*
 * Author studio guard. Any signed-in user may open their own studio (all data is filtered to
 * their own id by the stores). Local dev without a session: "dev preview" as an author, never in
 * production or when WAIMS_DEV_PREVIEW=0.
 */
export interface StudioAccess { user: { id: string; name: string; role: UserRole }; devPreview: boolean; redirectTo?: string }

export const STUDIO_NAV: NavGroup[] = [
  { items: [{ href: '/studio', label: 'Home', icon: 'home', any: [] }] },
  { title: 'Write', items: [
    { href: '/studio/books', label: 'My books', icon: 'book', any: [] },
    { href: '/studio/submissions', label: 'Submissions', icon: 'inbox', any: [] },
    { href: '/studio/certificates', label: 'Certificates', icon: 'award', any: [] },
  ] },
  { title: 'Grow', items: [
    { href: '/studio/analytics', label: 'Analytics', icon: 'chart', any: [] },
    { href: '/studio/earnings', label: 'Earnings', icon: 'wallet', any: [] },
    { href: '/studio/settings', label: 'Profile & settings', icon: 'settings', any: [] },
  ] },
];

export async function getStudioAccess(): Promise<StudioAccess> {
  const path = (await headers()).get('x-pathname') || '/studio';
  const token = (await cookies()).get('waims_session')?.value;
  const session = token ? defaultAuthEngine.validateSession(token) : null;
  if (session) return { user: { id: session.user.id, name: session.user.name, role: session.user.role as UserRole }, devPreview: false };
  const devAllowed = process.env.NODE_ENV !== 'production' && process.env.WAIMS_DEV_PREVIEW !== '0';
  if (devAllowed) return { user: { id: 'dev-author', name: 'Dev Preview', role: 'author' }, devPreview: true };
  return { user: { id: '', name: '', role: 'reader' }, devPreview: false, redirectTo: `/login?next=${encodeURIComponent(path)}` };
}
