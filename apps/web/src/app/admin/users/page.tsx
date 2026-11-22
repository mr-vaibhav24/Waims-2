import Link from 'next/link';
import { defaultAuthEngine, ensureFullDemoSeeded } from '@waims/db';
import { can, UserRoleSchema, type UserRole } from '@waims/types';
import { Search, ShieldCheck, Users } from 'lucide-react';
import { Dropdown } from '@waims/ui';
import { getPanelAccess } from '../../../components/panel/guard';
import { roleLabel, ROLE_TONE } from '../../../components/panel/roles';
import { RoleSelect } from './role-select';

/*
 * Users & roles (P1-T11). Real accounts from the auth store (no sample people). Search, role filter,
 * paging. Role changes: Super Admin only, audited, last Super Admin protected (server action).
 */
export const dynamic = 'force-dynamic';

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; page?: string }> }) {
  await ensureFullDemoSeeded();
  const sp = await searchParams;
  const access = await getPanelAccess();
  const canEdit = can({ id: access.user.id, role: access.user.role as UserRole }, 'admin.roles.manage');
  const role = UserRoleSchema.safeParse(sp.role);
  const q = (sp.q ?? '').trim().slice(0, 100);
  const page = Math.max(1, Number(sp.page) || 1);
  const res = defaultAuthEngine.listUsers({ page, pageSize: 25, role: role.success ? role.data : undefined, search: q || undefined });
  const roles = UserRoleSchema.options.map((r) => ({ value: r, label: roleLabel(r) }));
  const href = (p: number) => {
    const u = new URLSearchParams();
    if (q) u.set('q', q); if (role.success) u.set('role', role.data); if (p > 1) u.set('page', String(p));
    const s = u.toString(); return s ? `/admin/users?${s}` : '/admin/users';
  };

  return (
    <>
      <div className="p-head"><div><h1>Users & roles</h1><p className="sub">Everyone with an account. {canEdit ? 'Change a role from the list; every change is audited.' : 'Only a Super Admin can change roles.'}</p></div></div>

      <form method="get" role="search" className="p-card glass flex flex-wrap items-end gap-3 !py-3">
        <div className="p-field min-w-[220px] flex-1"><label htmlFor="u-q">Search</label>
          <div className="p-affix"><Search size={15} className="wi" aria-hidden="true" /><input id="u-q" name="q" type="search" defaultValue={q} placeholder="Name or email" maxLength={100} /></div>
        </div>
        <div className="p-field w-[200px]"><label htmlFor="u-role">Role</label><Dropdown id="u-role" name="role" defaultValue={role.success ? role.data : ''} options={[{ value: '', label: 'All roles' }, ...roles]} /></div>
        <button type="submit" className="p-btn primary">Apply</button>
        {(q || role.success) && <Link href="/admin/users" className="p-btn plain">Clear</Link>}
      </form>

      {res.items.length === 0 ? (
        <div className="p-card solid flex flex-col items-center gap-2 py-12 text-center">
          <Users size={26} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-ink">{q || role.success ? 'No users match these filters' : 'No accounts yet'}</p>
          <p className="text-[13px] text-ink-2">People appear here after they sign up.</p>
        </div>
      ) : (
        <div className="p-card solid !p-0 overflow-x-auto min-h-[520px] pb-60">
          <table className="p-table w-full">
            <thead><tr><th>Name</th><th>Email</th><th>Security</th><th>Joined</th><th className="min-w-[200px]">Role</th></tr></thead>
            <tbody>{res.items.map((u) => (
              <tr key={u.id} className="h-16">
                <td className="font-semibold text-ink">{u.name}{u.id === access.user.id && <span className="p-badge ml-2">You</span>}</td>
                <td className="text-ink-2">{u.email}</td>
                <td>
                  <span className="flex flex-wrap gap-1">
                    <span className={`p-badge ${u.emailVerified ? 'ok' : 'warn'}`}>{u.emailVerified ? 'Email verified' : 'Unverified'}</span>
                    {u.twoFactorEnabled && <span className="p-badge info"><ShieldCheck size={12} aria-hidden="true" />2FA</span>}
                  </span>
                </td>
                <td className="whitespace-nowrap text-ink-2">{new Date(u.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                <td className="min-w-[190px]">{canEdit && u.id !== access.user.id
                  ? <RoleSelect userId={u.id} name={u.name} role={u.role} roles={roles} />
                  : <span className={`p-badge ${ROLE_TONE[u.role] ?? ''}`}>{roleLabel(u.role)}</span>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}

      {res.totalPages > 1 && (
        <nav className="flex items-center justify-end gap-2 text-[12.5px]" aria-label="Pages">
          {page > 1 && <Link className="p-btn slim" href={href(page - 1)}>Previous</Link>}
          <span className="tabular-nums text-ink-2">Page {page} of {res.totalPages} · {res.total} users</span>
          {page < res.totalPages && <Link className="p-btn slim" href={href(page + 1)}>Next</Link>}
        </nav>
      )}
    </>
  );
}
