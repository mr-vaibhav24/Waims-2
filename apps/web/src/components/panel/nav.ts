import type { Permission } from '@waims/types';

/*
 * P1-T11: panel navigation. Each item lists the permissions that unlock it (any one is enough);
 * the menu shows only what the signed-in role may open (deny by default). The same list guards
 * the routes in the layout, so a hidden menu item is also a blocked page.
 */
export type NavIcon = 'home' | 'inbox' | 'book' | 'shield' | 'languages' | 'star' | 'building' | 'users' | 'wallet' | 'scroll' | 'settings' | 'key' | 'mail' | 'award' | 'calendar' | 'chart' | 'palette';
export interface NavItem { href: string; label: string; icon: NavIcon; any: Permission[] }
export interface NavGroup { title?: string; items: NavItem[]; /** Shown at the bottom of the sidebar (e.g. Development) */ bottom?: boolean }

export const PANEL_NAV: NavGroup[] = [
  { items: [{ href: '/admin', label: 'Dashboard', icon: 'home', any: ['admin.audit.view', 'submission.review.assigned', 'qrate.assess'] }] },
  {
    title: 'Review',
    items: [
      { href: '/admin/review', label: 'Submissions', icon: 'inbox', any: ['submission.review.assigned', 'submission.review.any'] },
      { href: '/admin/desk', label: 'Editorial desk', icon: 'inbox', any: ['editorial.assign'] },
      { href: '/admin/desk/mine', label: 'My queue', icon: 'inbox', any: ['editorial.review.junior', 'editorial.review.senior'] },
      { href: '/admin/editors', label: 'Editors', icon: 'users', any: ['editorial.profile.manage', 'admin.roles.manage'] },
      { href: '/admin/review/qrate', label: 'Qrate assessments', icon: 'star', any: ['qrate.assess'] },
      { href: '/admin/review/similarity', label: 'Similarity checks', icon: 'shield', any: ['submission.review.any'] },
      { href: '/admin/review/translation/demo-book', label: 'Translations', icon: 'languages', any: ['submission.review.any'] },
    ],
  },
  {
    title: 'Content',
    items: [
      { href: '/admin/books', label: 'Books', icon: 'book', any: ['publication.edit.any'] },
      { href: '/admin/institutions', label: 'Institutions', icon: 'building', any: ['admin.roles.manage'] },
    ],
  },
  {
    title: 'Business',
    items: [
      { href: '/admin/commerce', label: 'Orders & refunds', icon: 'wallet', any: ['commerce.refund.process'] },
      { href: '/admin/consultations', label: 'Consultations', icon: 'calendar', any: ['admin.settings.manage'] },
      { href: '/admin/events', label: 'Events', icon: 'calendar', any: ['admin.settings.manage'] },
    ],
  },
  {
    title: 'System',
    items: [
      { href: '/admin/users', label: 'Users & roles', icon: 'users', any: ['admin.roles.manage'] },
      { href: '/admin/inbox', label: 'Inbox', icon: 'mail', any: ['admin.settings.manage'] },
      { href: '/admin/audit', label: 'Audit log', icon: 'scroll', any: ['admin.audit.view'] },
      { href: '/admin/developer', label: 'Developer API', icon: 'key', any: ['api_keys.manage.any'] },
      { href: '/admin/settings', label: 'Settings', icon: 'settings', any: ['admin.settings.manage'] },
    ],
  },
  {
    title: 'Development',
    bottom: true,
    items: [
      { href: '/admin/roadmap', label: 'Roadmap', icon: 'chart', any: ['admin.roles.manage'] },
      { href: '/admin/design-system', label: 'Design system', icon: 'palette', any: ['admin.roles.manage'] },
    ],
  },
];

type Can = (permission: Permission) => boolean;

/** Menu groups filtered for this user. */
export function navFor(can: Can): NavGroup[] {
  return PANEL_NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.any.some(can)) })).filter((g) => g.items.length > 0);
}

/** Best-matching nav item for a path (longest href prefix). */
export function itemForPath(path: string): NavItem | undefined {
  const all = PANEL_NAV.flatMap((g) => g.items);
  return all
    .filter((i) => path === i.href || path.startsWith(i.href + '/'))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
