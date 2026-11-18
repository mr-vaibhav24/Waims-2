import { describe, it, expect } from 'vitest';
import { can, type UserRole } from '@waims/types';
import { itemForPath, navFor } from './nav';

const menuFor = (role: UserRole) =>
  navFor((p) => can({ id: 'u1', role }, p)).flatMap((g) => g.items.map((i) => i.href));

describe('panel navigation is role-based (P1-T11)', () => {
  it('readers and authors get no staff panel at all', () => {
    expect(menuFor('reader')).toEqual([]);
    expect(menuFor('author')).toEqual([]);
  });

  it('a Qrate assessor sees Qrate but not users, settings or refunds', () => {
    const m = menuFor('qrate_assessor');
    expect(m).toContain('/admin/review/qrate');
    expect(m).not.toContain('/admin/users');
    expect(m).not.toContain('/admin/settings');
    expect(m).not.toContain('/admin/commerce');
  });

  it('super admin sees every menu', () => {
    const m = menuFor('super_admin');
    for (const href of ['/admin', '/admin/review', '/admin/users', '/admin/settings', '/admin/audit']) expect(m).toContain(href);
  });

  it('proofreader sees assigned submissions but not Qrate, users, settings, or refunds', () => {
    const m = menuFor('proofreader');
    expect(m).toContain('/admin');
    expect(m).toContain('/admin/review');
    expect(m).not.toContain('/admin/review/qrate');
    expect(m).not.toContain('/admin/users');
    expect(m).not.toContain('/admin/settings');
    expect(m).not.toContain('/admin/commerce');
  });

  it('institution roles and broadcast team do not see super-admin system controls', () => {
    for (const role of ['institution_admin', 'institution_member', 'broadcast_media'] as const) {
      const m = menuFor(role);
      expect(m).not.toContain('/admin/users');
      expect(m).not.toContain('/admin/settings');
      expect(m).not.toContain('/admin/audit');
    }
  });

  it('maps deep paths to the most specific menu item', () => {
    expect(itemForPath('/admin/review/qrate/123')?.href).toBe('/admin/review/qrate');
    expect(itemForPath('/admin/review/abc')?.href).toBe('/admin/review');
    expect(itemForPath('/admin')?.href).toBe('/admin');
  });
});
