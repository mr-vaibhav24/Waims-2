import { describe, it, expect, beforeEach } from 'vitest';
import type { UserContext } from '@waims/types';
import { InMemoryAuditStore } from '../audit';
import { InstitutionEngine } from '../institutions/index';
import { parseTeamInviteCsv } from './csv-parser';
import { TeamInviteEngine } from './invite-engine';

describe('P4-T02 Team Invites & Member Logins', () => {
  let instEngine: InstitutionEngine;
  let auditStore: InMemoryAuditStore;
  let engine: TeamInviteEngine;
  let instAId: string;
  let instBId: string;
  let adminA: UserContext;
  let adminB: UserContext;
  const memberUser: UserContext = { id: 'user-member-1', role: 'institution_member' };

  beforeEach(() => {
    instEngine = new InstitutionEngine();
    auditStore = new InMemoryAuditStore();
    engine = new TeamInviteEngine({
      institutionEngine: instEngine,
      auditStore,
      appUrl: 'https://waims.org'
    });

    const instA = instEngine.createInstitution({
      name: 'Alpha Test University',
      domain: 'alpha.edu.test',
      contactEmail: 'dean@alpha.edu.test',
      billingOwnerId: 'user-admin-a'
    });
    instEngine.verifyDomain(instA.id);
    instAId = instA.id;
    adminA = { id: 'user-admin-a', role: 'institution_admin', institutionId: instAId };
    engine.ensureAdminMember({
      institutionId: instAId,
      userId: 'user-admin-a',
      email: 'dean@alpha.edu.test',
      name: 'Alpha Admin'
    });

    const instB = instEngine.createInstitution({
      name: 'Beta Test University',
      domain: 'beta.edu.test',
      contactEmail: 'dean@beta.edu.test',
      billingOwnerId: 'user-admin-b'
    });
    instEngine.verifyDomain(instB.id);
    instBId = instB.id;
    adminB = { id: 'user-admin-b', role: 'institution_admin', institutionId: instBId };
  });

  describe('S1: Expiring Single-Use Hashed Invite Links & Security', () => {
    it('hashes tokens at rest, binds to email, enforces single-use, and blocks unverified institutions', async () => {
      // Unverified institution cannot invite
      const unverified = instEngine.createInstitution({
        name: 'Pending College',
        domain: 'pending.edu.test',
        contactEmail: 'dean@pending.edu.test',
        billingOwnerId: 'user-pending'
      });
      await expect(
        engine.createInvite(
          { id: 'user-pending', role: 'institution_admin', institutionId: unverified.id },
          { institutionId: unverified.id, email: 'scholar@pending.edu.test', name: 'Scholar' }
        )
      ).rejects.toThrow(/verified/i);

      // Create valid invite
      const created = await engine.createInvite(adminA, {
        institutionId: instAId,
        email: 'scholar1@alpha.edu.test',
        name: 'Scholar One',
        department: 'Physics',
        role: 'reviewer'
      });

      expect(created.inviteUrl).toContain(created.token);
      const stored = engine._getStoredInviteForTesting(created.invite.id);
      expect(stored?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(stored?.tokenHash).not.toBe(created.token);
      expect(JSON.stringify(engine.listInvites(adminA, instAId))).not.toContain(created.token);

      // Email binding check (OWASP A01): wrong user cannot accept
      expect(() =>
        engine.acceptInvite(created.token, {
          id: 'attacker-id',
          email: 'attacker@evil.test',
          name: 'Attacker'
        })
      ).toThrow(/different email address/i);

      // Invited user accepts -> becomes active, billing-exempt member
      const accepted = engine.acceptInvite(created.token, {
        id: 'scholar-1-uid',
        email: 'SCHOLAR1@alpha.edu.test',
        name: 'Scholar One'
      });
      expect(accepted.member.status).toBe('active');
      expect(accepted.member.role).toBe('reviewer');
      expect(accepted.member.billingExempt).toBe(true);
      expect(accepted.invite.status).toBe('accepted');

      // Single-use replay fails
      expect(() =>
        engine.acceptInvite(created.token, {
          id: 'scholar-1-uid',
          email: 'scholar1@alpha.edu.test'
        })
      ).toThrow(/already been used/i);
    });

    it('rejects expired invites, revoked invites, and old tokens after resend', async () => {
      const now = 1_700_000_000_000;
      const first = await engine.createInvite(
        adminA,
        {
          institutionId: instAId,
          email: 'expire@alpha.edu.test',
          name: 'Expiry Check',
          expiresInDays: 7
        },
        { now }
      );

      // Expired after 8 days
      expect(() =>
        engine.acceptInvite(
          first.token,
          { id: 'u1', email: 'expire@alpha.edu.test' },
          { now: now + 8 * 24 * 60 * 60 * 1000 }
        )
      ).toThrow(/expired/i);

      // Resend rotates token hash and resets expiry -> old token invalid, new token works
      const resent = await engine.resendInvite(adminA, instAId, first.invite.id, { now: now + 1000 });
      expect(resent.token).not.toBe(first.token);
      expect(() =>
        engine.acceptInvite(first.token, { id: 'u1', email: 'expire@alpha.edu.test' }, { now: now + 2000 })
      ).toThrow(/Invalid invite link/i);

      // Revoke immediately blocks acceptance
      const revoked = engine.revokeInvite(adminA, instAId, first.invite.id);
      expect(revoked.status).toBe('revoked');
      expect(() =>
        engine.acceptInvite(resent.token, { id: 'u1', email: 'expire@alpha.edu.test' }, { now: now + 3000 })
      ).toThrow(/revoked/i);
    });

    it('enforces cross-institution IDOR isolation and plan seat quotas', async () => {
      // Admin A cannot invite into Institution B; regular member cannot invite
      await expect(
        engine.createInvite(adminA, {
          institutionId: instBId,
          email: 'x@beta.edu.test',
          name: 'Cross Tenant'
        })
      ).rejects.toThrow(/Forbidden/i);

      await expect(
        engine.createInvite(memberUser, {
          institutionId: instAId,
          email: 'x@alpha.edu.test',
          name: 'Unauthorized'
        })
      ).rejects.toThrow(/Forbidden/i);

      // Admin B CAN invite into own Institution B
      const instBInvite = await engine.createInvite(adminB, {
        institutionId: instBId,
        email: 'ok@beta.edu.test',
        name: 'Beta Scholar'
      });
      expect(instBInvite.invite.institutionId).toBe(instBId);

      // Set tight quota of 2 seats on Inst A (1 active admin already occupies 1 seat)
      instEngine.getInstitution(instAId)!.quotas.facultyMembersLimit = 2;

      await engine.createInvite(adminA, {
        institutionId: instAId,
        email: 'seat2@alpha.edu.test',
        name: 'Seat Two'
      });

      await expect(
        engine.createInvite(adminA, {
          institutionId: instAId,
          email: 'seat3@alpha.edu.test',
          name: 'Seat Three'
        })
      ).rejects.toThrow(/seat quota reached/i);
    });
  });

  describe('S2: Bulk CSV Parser & Two-Phase Import Protection', () => {
    it('parses RFC-4180 CSV, detects formula injection, invalid emails/roles, and duplicates', () => {
      const csv = [
        'name,email,department,role',
        '"Dr. Meera, PhD",meera@alpha.edu.test,Computer Science,reviewer',
        '=CMD("calc"),evil@alpha.edu.test,Math,member',
        'Bad Email,not-an-email,Physics,member',
        'Bad Role,role@alpha.edu.test,Biology,super_admin',
        'Duplicate,meera@alpha.edu.test,CS,member',
        'Valid Scholar,valid@alpha.edu.test,History,member'
      ].join('\n');

      const parsed = parseTeamInviteCsv(csv);
      expect(parsed.totalRows).toBe(6);
      expect(parsed.validRows).toHaveLength(2);
      expect(parsed.validRows[0].name).toBe('Dr. Meera, PhD');
      expect(parsed.errors).toHaveLength(4);
      expect(parsed.errors[0].reason).toMatch(/formula prefix/i);
    });

    it('never sends partial invites on CSV errors unless allowPartial=true is explicitly confirmed', async () => {
      const csvWithError = [
        'name,email,department,role',
        'Good One,good1@alpha.edu.test,Physics,member',
        'Bad One,invalid-email,Chemistry,member'
      ].join('\n');

      // Dry-run preview returns detailed error report and sends 0 invites
      const preview = await engine.importBulkCsv(adminA, {
        institutionId: instAId,
        csvContent: csvWithError,
        dryRun: true
      });
      expect(preview.sentCount).toBe(0);
      expect(preview.preview.validRows).toHaveLength(1);
      expect(preview.preview.errors).toHaveLength(1);
      expect(preview.preview.canCommit).toBe(false);

      // Commit without allowPartial rejects and sends ZERO invites
      await expect(
        engine.importBulkCsv(adminA, {
          institutionId: instAId,
          csvContent: csvWithError,
          dryRun: false,
          allowPartial: false
        })
      ).rejects.toThrow(/validation error/i);
      expect(engine.listInvites(adminA, instAId)).toHaveLength(0);

      // Commit WITH explicit allowPartial=true sends only the valid row
      const partial = await engine.importBulkCsv(adminA, {
        institutionId: instAId,
        csvContent: csvWithError,
        dryRun: false,
        allowPartial: true
      });
      expect(partial.sentCount).toBe(1);
      expect(engine.listInvites(adminA, instAId)).toHaveLength(1);
    });
  });

  describe('S3: Member Directory Search, Role Updates & Chapter-Preserving Deactivation', () => {
    it('searches members, updates roles, frees seats on deactivation while preserving chapters, and protects last admin', async () => {
      const inv = await engine.createInvite(adminA, {
        institutionId: instAId,
        email: 'faculty@alpha.edu.test',
        name: 'Faculty Member',
        department: 'Data Science',
        role: 'member'
      });
      const { member } = engine.acceptInvite(inv.token, {
        id: 'faculty-uid',
        email: 'faculty@alpha.edu.test',
        name: 'Faculty Member'
      });

      // Search & filter
      const searched = engine.listMembers(adminA, { institutionId: instAId, q: 'Data Science' });
      expect(searched.data).toHaveLength(1);
      expect(searched.seatQuota.activeMembers).toBe(2);

      // Update role
      const promoted = engine.updateMember(adminA, instAId, member.id, { role: 'reviewer' });
      expect(promoted.role).toBe('reviewer');

      // Cannot deactivate the last active institution admin
      const adminList = engine.listMembers(adminA, { institutionId: instAId, role: 'institution_admin' });
      expect(() => engine.deactivateMember(adminA, instAId, adminList.data[0].id)).toThrow(
        /last active institution admin/i
      );

      // Deactivate non-admin member -> chaptersPreserved stays true and seat frees up
      const deactivated = engine.deactivateMember(adminA, instAId, member.id, 'Sabbatical ended');
      expect(deactivated.status).toBe('deactivated');
      expect(deactivated.chaptersPreserved).toBe(true);
      expect(engine.listMembers(adminA, { institutionId: instAId }).seatQuota.activeMembers).toBe(1);

      // Audit logs captured full lifecycle
      expect(auditStore.query({ action: 'team_invite_created' }).length).toBeGreaterThanOrEqual(1);
      expect(auditStore.query({ action: 'team_invite_accepted' })).toHaveLength(1);
      expect(auditStore.query({ action: 'team_member_updated' })).toHaveLength(1);
      expect(auditStore.query({ action: 'team_member_deactivated' })).toHaveLength(1);
    });
  });
});
