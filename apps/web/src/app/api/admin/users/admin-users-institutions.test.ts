import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuditStore, defaultAuthEngine, defaultInstitutionEngine } from '@waims/db';
import { GET as listUsers } from './route';
import { PATCH as changeRole } from './[id]/role/route';
import { GET as listInstitutions } from '../institutions/route';
import { GET as getInstitution } from '../institutions/[id]/route';

function signIn(
  name: string,
  email: string,
  role: 'author' | 'admin' | 'super_admin'
): { id: string; token: string } {
  const { user } = defaultAuthEngine.register({ name, email, password: 'Str0ng!Passw0rd#2026', role });
  const res = defaultAuthEngine.login({ email, password: 'Str0ng!Passw0rd#2026' });
  if (!res.success || !res.sessionToken) throw new Error('test login failed');
  return { id: user.id, token: res.sessionToken };
}

function makeReq(url: string, init: { method?: string; token?: string; body?: unknown } = {}): NextRequest {
  const headers = new Headers();
  if (init.token) headers.set('cookie', `waims_session=${init.token}`);
  if (init.body !== undefined) headers.set('content-type', 'application/json');
  return new NextRequest(url, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

describe('Queue v6 #12: Admin Users & Institutions APIs', () => {
  const stamp = Date.now();

  beforeEach(() => {
    defaultInstitutionEngine.reset();
  });

  it('lists paged safe users without passwordHash/totpSecret, enforces admin.roles.manage, and blocks removing the last super_admin', async () => {
    const superAdmin = signIn('Chief Owner', `sa-${stamp}@example.test`, 'super_admin');
    const admin = signIn('Desk Admin', `adm-${stamp}@example.test`, 'admin');
    const author = signIn('Author One', `au-${stamp}@example.test`, 'author');

    // Non-admin blocked (403)
    const forbidList = await listUsers(makeReq('http://localhost/api/admin/users', { token: author.token }));
    expect(forbidList.status).toBe(403);

    // Admin lists users safely
    const listRes = await listUsers(
      makeReq('http://localhost/api/admin/users?page=1&pageSize=10', { token: admin.token })
    );
    expect(listRes.status).toBe(200);
    const listBody = await listRes.json();
    expect(listBody.total).toBeGreaterThanOrEqual(3);
    expect(JSON.stringify(listBody)).not.toContain('passwordHash');
    expect(JSON.stringify(listBody)).not.toContain('totpSecret');

    // Regular admin lacks admin.roles.manage -> 403
    const forbidRole = await changeRole(
      makeReq(`http://localhost/api/admin/users/${author.id}/role`, {
        method: 'PATCH',
        token: admin.token,
        body: { role: 'qrate_assessor' },
      }),
      { params: Promise.resolve({ id: author.id }) }
    );
    expect(forbidRole.status).toBe(403);

    // Super admin promotes author -> 200 + audit record
    const okRole = await changeRole(
      makeReq(`http://localhost/api/admin/users/${author.id}/role`, {
        method: 'PATCH',
        token: superAdmin.token,
        body: { role: 'qrate_assessor' },
      }),
      { params: Promise.resolve({ id: author.id }) }
    );
    expect(okRole.status).toBe(200);
    const roleBody = await okRole.json();
    expect(roleBody.previousRole).toBe('author');
    expect(roleBody.role).toBe('qrate_assessor');
    expect(defaultAuditStore.query({ action: 'role_change', entityId: author.id }).length).toBeGreaterThan(0);

    // Super admin cannot demote the LAST super_admin -> 409
    const lastGuard = await changeRole(
      makeReq(`http://localhost/api/admin/users/${superAdmin.id}/role`, {
        method: 'PATCH',
        token: superAdmin.token,
        body: { role: 'admin' },
      }),
      { params: Promise.resolve({ id: superAdmin.id }) }
    );
    expect(lastGuard.status).toBe(409);
  });

  it('lists institutions paged and returns detail + members for staff only', async () => {
    const admin = signIn('Admin', `inst-adm-${stamp}@example.test`, 'admin');
    const author = signIn('Author', `inst-au-${stamp}@example.test`, 'author');
    const inst = defaultInstitutionEngine.createInstitution({
      name: 'Nalanda Research Press',
      domain: 'nalanda.example.test',
      contactEmail: 'press@nalanda.example.test',
      billingOwnerId: author.id,
    });

    const forbid = await listInstitutions(
      makeReq('http://localhost/api/admin/institutions', { token: author.token })
    );
    expect(forbid.status).toBe(403);

    const listRes = await listInstitutions(
      makeReq('http://localhost/api/admin/institutions?q=nalanda', { token: admin.token })
    );
    expect(listRes.status).toBe(200);
    const body = await listRes.json();
    expect(body.total).toBe(1);
    expect(body.items[0].id).toBe(inst.id);

    const detailRes = await getInstitution(
      makeReq(`http://localhost/api/admin/institutions/${inst.id}`, { token: admin.token }),
      { params: Promise.resolve({ id: inst.id }) }
    );
    expect(detailRes.status).toBe(200);
    const detail = await detailRes.json();
    expect(detail.institution.domain).toBe('nalanda.example.test');
    expect(detail.members).toHaveLength(1);

    const missing = await getInstitution(
      makeReq('http://localhost/api/admin/institutions/nonexistent', { token: admin.token }),
      { params: Promise.resolve({ id: 'nonexistent' }) }
    );
    expect(missing.status).toBe(404);
  });
});
