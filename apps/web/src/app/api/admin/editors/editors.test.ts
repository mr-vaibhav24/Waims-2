import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultEditorProfileStore } from '@waims/db';
import { GET as listEditors, POST as createEditor } from './route';
import { GET as getEditor, PATCH as patchEditor } from './[userId]/route';
import { PUT as setDedicated, DELETE as removeDedicated } from './dedicated-clients/[clientId]/route';

function signIn(
  name: string,
  email: string,
  role: 'author' | 'junior_editor' | 'senior_editor' | 'admin' | 'super_admin'
): { token: string; userId: string } {
  const { user } = defaultAuthEngine.register({
    name,
    email,
    password: 'Str0ng!Passw0rd#2026',
    role,
  });
  const res = defaultAuthEngine.login({ email, password: 'Str0ng!Passw0rd#2026' });
  if (!res.success || !res.sessionToken) throw new Error('login failed');
  return { token: res.sessionToken, userId: user.id };
}

function makeReq(
  url: string,
  init: { method?: string; token?: string; body?: unknown } = {}
): NextRequest {
  const headers = new Headers();
  if (init.token) headers.set('cookie', `waims_session=${init.token}`);
  if (init.body !== undefined) headers.set('content-type', 'application/json');
  return new NextRequest(url, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

describe('P2-T22 Editor Roles & Profiles API Routes', () => {
  beforeEach(() => {
    defaultEditorProfileStore.clear();
  });

  it('enforces deny-by-default A01, admin.roles.manage for tiers, last-senior guard, and dedicated client mapping', async () => {
    const suffix = `${Date.now()}-${Math.random()}`;
    const superAdmin = signIn('Super', `ed-sa-${suffix}@example.test`, 'super_admin');
    const admin = signIn('Admin', `ed-ad-${suffix}@example.test`, 'admin');
    const junior = signIn('Junior Ed', `ed-jr-${suffix}@example.test`, 'junior_editor');
    const author = signIn('Author', `ed-au-${suffix}@example.test`, 'author');

    // Unauth -> 401
    expect((await listEditors(makeReq('http://localhost/api/admin/editors'))).status).toBe(401);

    // Author -> 403
    expect(
      (await listEditors(makeReq('http://localhost/api/admin/editors', { token: author.token })))
        .status
    ).toBe(403);

    // Regular admin cannot assign/create tiers (requires admin.roles.manage) -> 403
    const adminPost = await createEditor(
      makeReq('http://localhost/api/admin/editors', {
        method: 'POST',
        token: admin.token,
        body: {
          userId: junior.userId,
          displayName: 'Junior Ed',
          email: `ed-jr-${suffix}@example.test`,
          tier: 'senior',
          languages: ['en', 'hi'],
        },
      })
    );
    expect(adminPost.status).toBe(403);

    // Super admin creates senior + junior profiles
    const createdSenior = await createEditor(
      makeReq('http://localhost/api/admin/editors', {
        method: 'POST',
        token: superAdmin.token,
        body: {
          userId: 'senior-user-1',
          displayName: 'Senior Editor One',
          email: 'senior1@waims.org',
          tier: 'senior',
          languages: ['en', 'hi'],
          streams: ['Physics'],
          weeklyCapacityPoints: 30,
        },
      })
    );
    expect(createdSenior.status).toBe(201);

    const createdJunior = await createEditor(
      makeReq('http://localhost/api/admin/editors', {
        method: 'POST',
        token: superAdmin.token,
        body: {
          userId: junior.userId,
          displayName: 'Junior Ed',
          email: `ed-jr-${suffix}@example.test`,
          tier: 'junior',
          languages: ['hi'],
          weeklyCapacityPoints: 15,
        },
      })
    );
    expect(createdJunior.status).toBe(201);

    // Cannot demote the last remaining senior editor -> 409 LAST_SENIOR_EDITOR
    const demoteBlocked = await patchEditor(
      makeReq('http://localhost/api/admin/editors/senior-user-1', {
        method: 'PATCH',
        token: superAdmin.token,
        body: { tier: 'junior' },
      }),
      { params: Promise.resolve({ userId: 'senior-user-1' }) }
    );
    expect(demoteBlocked.status).toBe(409);

    // Junior editor cannot inspect another editor profile -> 404 (no existence leak)
    const peekOther = await getEditor(
      makeReq('http://localhost/api/admin/editors/senior-user-1', { token: junior.token }),
      { params: Promise.resolve({ userId: 'senior-user-1' }) }
    );
    expect(peekOther.status).toBe(404);

    // Junior editor can update own leave status, but NOT own weeklyCapacityPoints -> 403
    const selfCapBlocked = await patchEditor(
      makeReq(`http://localhost/api/admin/editors/${junior.userId}`, {
        method: 'PATCH',
        token: junior.token,
        body: { weeklyCapacityPoints: 99 },
      }),
      { params: Promise.resolve({ userId: junior.userId }) }
    );
    expect(selfCapBlocked.status).toBe(403);

    const futureLeave = new Date(Date.now() + 2 * 86_400_000).toISOString();
    const selfLeaveOk = await patchEditor(
      makeReq(`http://localhost/api/admin/editors/${junior.userId}`, {
        method: 'PATCH',
        token: junior.token,
        body: { status: 'on_leave', leaveUntil: futureLeave },
      }),
      { params: Promise.resolve({ userId: junior.userId }) }
    );
    expect(selfLeaveOk.status).toBe(200);
    expect((await selfLeaveOk.json()).editor.status).toBe('on_leave');

    // Admin sets dedicated enterprise client mapping -> 200, then deletes -> 200
    const dedicated = await setDedicated(
      makeReq('http://localhost/api/admin/editors/dedicated-clients/inst-1', {
        method: 'PUT',
        token: admin.token,
        body: {
          clientName: 'National Law University Press',
          clientType: 'institution',
          primaryEditorId: 'senior-user-1',
          backupEditorId: junior.userId,
        },
      }),
      { params: Promise.resolve({ clientId: 'inst-1' }) }
    );
    expect(dedicated.status).toBe(200);
    expect((await dedicated.json()).mapping.primaryEditorId).toBe('senior-user-1');

    const del = await removeDedicated(
      makeReq('http://localhost/api/admin/editors/dedicated-clients/inst-1', {
        method: 'DELETE',
        token: admin.token,
      }),
      { params: Promise.resolve({ clientId: 'inst-1' }) }
    );
    expect(del.status).toBe(200);
  });
});
