import { cookies, headers } from 'next/headers';
import { defaultAuthEngine } from '@waims/db';
import { can, type Permission, type UserRole } from '@waims/types';
import { itemForPath, navFor, type NavGroup } from './nav';

export interface PanelAccess {
  user: { id: string; name: string; role: UserRole };
  nav: NavGroup[];
  devPreview: boolean;
  /** Where to send the visitor instead, if they may not see this page */
  redirectTo?: string;
}

/**
 * P1-T11 route guard for the panel (server side, runs on every request to /admin/**).
 * - Production: a valid session is required (else /login); a staff role is required (else home);
 *   a page the role may not open sends the user to the panel home. Deny by default.
 * - Local development without a session: "dev preview" as Super Admin, clearly labelled, so the
 *   team can see the screens before real accounts exist. Never active when NODE_ENV=production
 *   or when WAIMS_DEV_PREVIEW=0.
 */
export async function getPanelAccess(): Promise<PanelAccess> {
  const path = (await headers()).get('x-pathname') || '/admin';
  const token = (await cookies()).get('waims_session')?.value;
  const session = token ? defaultAuthEngine.validateSession(token) : null;

  const devAllowed = process.env.NODE_ENV !== 'production' && process.env.WAIMS_DEV_PREVIEW !== '0';
  if (!session && !devAllowed) {
    return { user: { id: '', name: '', role: 'reader' }, nav: [], devPreview: false, redirectTo: `/login?next=${encodeURIComponent(path)}` };
  }

  const user = session
    ? { id: session.user.id, name: session.user.name, role: session.user.role as UserRole }
    : { id: 'dev-preview', name: 'Dev Preview', role: 'super_admin' as UserRole };
  const ctx = { id: user.id, role: user.role };
  const allowed = (p: Permission) => can(ctx, p);
  const nav = navFor(allowed);

  if (nav.length === 0) return { user, nav, devPreview: !session, redirectTo: '/' };

  const item = itemForPath(path);
  if (item && !item.any.some(allowed)) {
    const home = nav[0]!.items[0]!.href;
    return { user, nav, devPreview: !session, redirectTo: home };
  }
  return { user, nav, devPreview: !session };
}
