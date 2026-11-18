import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { NextRequest } from 'next/server';
import {
  defaultAuthEngine,
  defaultInstitutionEngine,
  defaultTeamInviteEngine
} from '@waims/db';
import { GET as listInvites, POST as createInvite } from './invites/route';
import { POST as bulkCsvInvite } from './invites/bulk-csv/route';
import { POST as acceptInvite } from './invites/accept/route';
import { DELETE as revokeInvite } from './invites/[id]/route';
import { POST as resendInvite } from './invites/[id]/resend/route';
import { GET as listMembers } from './members/route';
import { PATCH as updateMember, DELETE as deactivateMember } from './members/[memberId]/route';

function makeReq(
  url: string,
  options?: { method?: string; sessionToken?: string; body?: unknown }
): NextRequest {
  const headers = new Headers();
  if (options?.sessionToken) headers.set('cookie', `waims_session=${options.sessionToken}`);
  if (options?.body !== undefined) headers.set('content-type', 'application/json');
  return new NextRequest(url, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined
  });
}

describe('P4-T02 Team Invites & Member Logins API Integration Tests', () => {
  let instAId = '';
  let instBId = '';
  let adminASession = '';
  let adminBSession = '';
  let scholarSession = '';
  let scholarEmail = '';

  beforeAll(() => {
    defaultInstitutionEngine.reset();
    defaultTeamInviteEngine.reset();

    const suffix = Date.now();
    const adminAEmail = `team-admin-a-${suffix}@alpha.test`;
    const regA = defaultAuthEngine.register({
      name: 'Admin A',
      email: adminAEmail,
      password: 'StrongPassword#2026',
      role: 'institution_admin'
    });
    adminASession = defaultAuthEngine.login({
      email: adminAEmail,
      password: 'StrongPassword#2026'
    }).sessionToken!;

    const instA = defaultInstitutionEngine.createInstitution({
      name: 'Alpha Research Inst',
      domain: 'alpha.test',
      contactEmail: adminAEmail,
      billingOwnerId: regA.user.id
    });
    defaultInstitutionEngine.verifyDomain(instA.id);
    instAId = instA.id;
    defaultTeamInviteEngine.ensureAdminMember({
      institutionId: instAId,
      userId: regA.user.id,
      email: adminAEmail,
      name: 'Admin A'
    });

    const adminBEmail = `team-admin-b-${suffix}@beta.test`;
    const regB = defaultAuthEngine.register({
      name: 'Admin B',
      email: adminBEmail,
      password: 'StrongPassword#2026',
      role: 'institution_admin'
    });
    adminBSession = defaultAuthEngine.login({
      email: adminBEmail,
      password: 'StrongPassword#2026'
    }).sessionToken!;

    const instB = defaultInstitutionEngine.createInstitution({
      name: 'Beta Research Inst',
      domain: 'beta.test',
      contactEmail: adminBEmail,
      billingOwnerId: regB.user.id
    });
    defaultInstitutionEngine.verifyDomain(instB.id);
    instBId = instB.id;

    scholarEmail = `team-scholar-${suffix}@alpha.test`;
    defaultAuthEngine.register({
      name: 'Invited Scholar',
      email: scholarEmail,
      password: 'StrongPassword#2026',
      role: 'reader'
    });
    scholarSession = defaultAuthEngine.login({
      email: scholarEmail,
      password: 'StrongPassword#2026'
    }).sessionToken!;
  });

  afterAll(() => {
    defaultTeamInviteEngine.reset();
    defaultInstitutionEngine.reset();
  });

  it('completes end-to-end invite -> resend -> accept -> list -> update role -> deactivate flow while blocking cross-institution IDOR', async () => {
    // 1. Cross-institution IDOR: Admin B cannot invite into Inst A
    const idor = await createInvite(
      makeReq('http://localhost:3000/api/teams/invites', {
        method: 'POST',
        sessionToken: adminBSession,
        body: { institutionId: instAId, email: scholarEmail, name: 'IDOR Attempt' }
      })
    );
    expect(idor.status).toBe(403);

    // 2. Admin A invites scholar
    const invRes = await createInvite(
      makeReq('http://localhost:3000/api/teams/invites', {
        method: 'POST',
        sessionToken: adminASession,
        body: {
          institutionId: instAId,
          email: scholarEmail,
          name: 'Invited Scholar',
          department: 'Mathematics',
          role: 'member'
        }
      })
    );
    expect(invRes.status).toBe(201);
    const invBody = await invRes.json();
    const inviteId = invBody.data.id as string;

    // 3. Resend rotates token
    const resendRes = await resendInvite(
      makeReq(`http://localhost:3000/api/teams/invites/${inviteId}/resend`, {
        method: 'POST',
        sessionToken: adminASession,
        body: { institutionId: instAId }
      }),
      { params: Promise.resolve({ id: inviteId }) }
    );
    expect(resendRes.status).toBe(200);
    const resendBody = await resendRes.json();
    const freshToken = new URL(resendBody.inviteUrl as string).searchParams.get('token')!;

    // 4. Scholar accepts with matching email session
    const acceptRes = await acceptInvite(
      makeReq('http://localhost:3000/api/teams/invites/accept', {
        method: 'POST',
        sessionToken: scholarSession,
        body: { token: freshToken }
      })
    );
    expect(acceptRes.status).toBe(200);
    const acceptBody = await acceptRes.json();
    const memberId = acceptBody.data.member.id as string;
    expect(acceptBody.data.member.billingExempt).toBe(true);

    // 5. List members (Admin B rejected, Admin A sees member)
    const idorMembers = await listMembers(
      makeReq(`http://localhost:3000/api/teams/members?institutionId=${instAId}`, {
        sessionToken: adminBSession
      })
    );
    expect(idorMembers.status).toBe(403);

    const membersRes = await listMembers(
      makeReq(`http://localhost:3000/api/teams/members?institutionId=${instAId}&q=Mathematics`, {
        sessionToken: adminASession
      })
    );
    expect(membersRes.status).toBe(200);
    const membersBody = await membersRes.json();
    expect(membersBody.data).toHaveLength(1);

    // 6. Update member role to reviewer
    const patchRes = await updateMember(
      makeReq(`http://localhost:3000/api/teams/members/${memberId}`, {
        method: 'PATCH',
        sessionToken: adminASession,
        body: { institutionId: instAId, role: 'reviewer' }
      }),
      { params: Promise.resolve({ memberId }) }
    );
    expect(patchRes.status).toBe(200);
    expect((await patchRes.json()).data.role).toBe('reviewer');

    // 7. Deactivate member (chapters preserved)
    const delRes = await deactivateMember(
      makeReq(`http://localhost:3000/api/teams/members/${memberId}?institutionId=${instAId}`, {
        method: 'DELETE',
        sessionToken: adminASession
      }),
      { params: Promise.resolve({ memberId }) }
    );
    expect(delRes.status).toBe(200);
    const delBody = await delRes.json();
    expect(delBody.data.status).toBe('deactivated');
    expect(delBody.data.chaptersPreserved).toBe(true);

    // 8. Bulk CSV preview + commit + revoke
    const csvRes = await bulkCsvInvite(
      makeReq('http://localhost:3000/api/teams/invites/bulk-csv', {
        method: 'POST',
        sessionToken: adminASession,
        body: {
          institutionId: instAId,
          csvContent: 'name,email,department,role\nCSV Scholar,csv1@alpha.test,Physics,member',
          dryRun: false
        }
      })
    );
    expect(csvRes.status).toBe(201);
    const csvBody = await csvRes.json();
    expect(csvBody.sentCount).toBe(1);

    const csvInviteId = csvBody.invites[0].id as string;
    const revRes = await revokeInvite(
      makeReq(`http://localhost:3000/api/teams/invites/${csvInviteId}?institutionId=${instAId}`, {
        method: 'DELETE',
        sessionToken: adminASession
      }),
      { params: Promise.resolve({ id: csvInviteId }) }
    );
    expect(revRes.status).toBe(200);
    expect((await revRes.json()).data.status).toBe('revoked');

    const listedInvites = await listInvites(
      makeReq(`http://localhost:3000/api/teams/invites?institutionId=${instAId}`, {
        sessionToken: adminASession
      })
    );
    expect(listedInvites.status).toBe(200);
    expect(instBId).toBeTruthy();
  });
});
