import crypto from 'node:crypto';
import {
  AppError,
  BulkCsvInviteRequestSchema,
  type BulkCsvInviteRequest,
  type BulkCsvPreviewReport,
  CreateTeamInviteRequestSchema,
  type CreateTeamInviteRequest,
  type TeamInviteStatus,
  type TeamInviteSummary,
  type TeamMemberRecord,
  type TeamMemberRole,
  TeamMembersQuerySchema,
  type TeamMembersQuery,
  UpdateTeamMemberRequestSchema,
  type UpdateTeamMemberRequest,
  type UserContext,
  can
} from '@waims/types';
import { defaultAuditStore, type InMemoryAuditStore } from '../audit';
import { defaultInstitutionEngine, type InstitutionEngine } from '../institutions/index';
import { notify } from '../notifications/service';
import { parseTeamInviteCsv } from './csv-parser';

interface StoredTeamInvite {
  id: string;
  institutionId: string;
  email: string;
  name: string;
  department: string;
  role: TeamMemberRole;
  tokenHash: string; // SHA-256 hex digest; raw token is NEVER stored
  status: TeamInviteStatus;
  invitedBy: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  acceptedByUserId: string | null;
  revokedAt: Date | null;
  revokedBy: string | null;
  createdAt: Date;
}

export interface InviteDispatchResult {
  invite: TeamInviteSummary;
  inviteUrl: string;
  token: string;
}

export interface BulkCsvCommitResult {
  preview: BulkCsvPreviewReport;
  sentCount: number;
  invites: InviteDispatchResult[];
}

export function hashInviteToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function verifyInviteTokenHash(rawToken: string, storedHash: string): boolean {
  try {
    const computed = Buffer.from(hashInviteToken(rawToken), 'hex');
    const expected = Buffer.from(storedHash, 'hex');
    if (computed.length !== expected.length || computed.length === 0) return false;
    return crypto.timingSafeEqual(computed, expected);
  } catch {
    return false;
  }
}

function toInviteSummary(record: StoredTeamInvite): TeamInviteSummary {
  return {
    id: record.id,
    institutionId: record.institutionId,
    email: record.email,
    name: record.name,
    department: record.department,
    role: record.role,
    status: record.status,
    invitedBy: record.invitedBy,
    expiresAt: record.expiresAt.toISOString(),
    acceptedAt: record.acceptedAt ? record.acceptedAt.toISOString() : null,
    revokedAt: record.revokedAt ? record.revokedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString()
  };
}

export interface TeamInviteEngineOptions {
  institutionEngine?: InstitutionEngine;
  auditStore?: InMemoryAuditStore;
  appUrl?: string;
}

/**
 * WAIMS 2.0 Team Invites & Member Management Engine (P4-T02).
 * Handles expiring single-use hashed invite tokens, bulk CSV import with validation reports,
 * institution seat-quota enforcement, RBAC/tenancy isolation, and chapter-preserving deactivation.
 */
export class TeamInviteEngine {
  private invites: Map<string, StoredTeamInvite> = new Map();
  private members: Map<string, TeamMemberRecord> = new Map();
  private readonly institutionEngine: InstitutionEngine;
  private readonly auditStore: InMemoryAuditStore;
  private readonly appUrl: string;

  constructor(options: TeamInviteEngineOptions = {}) {
    this.institutionEngine = options.institutionEngine ?? defaultInstitutionEngine;
    this.auditStore = options.auditStore ?? defaultAuditStore;
    this.appUrl = (options.appUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  }

  public reset(): void {
    this.invites.clear();
    this.members.clear();
  }

  /**
   * Seed the initial billing owner / admin into the team member roster if not present.
   */
  public ensureAdminMember(params: {
    institutionId: string;
    userId: string;
    email: string;
    name: string;
    department?: string;
  }): TeamMemberRecord {
    const existing = this.findMemberByEmail(params.institutionId, params.email);
    if (existing) return existing;

    const record: TeamMemberRecord = {
      id: crypto.randomUUID(),
      institutionId: params.institutionId,
      userId: params.userId,
      email: params.email.toLowerCase(),
      name: params.name,
      department: params.department ?? 'Administration',
      role: 'institution_admin',
      status: 'active',
      billingExempt: true,
      chaptersPreserved: true,
      joinedAt: new Date().toISOString(),
      deactivatedAt: null,
      deactivatedBy: null
    };
    this.members.set(record.id, record);
    return record;
  }

  /**
   * Create a single expiring, single-use team invite bound to (institutionId, email).
   */
  public async createInvite(
    actor: UserContext | null | undefined,
    rawInput: CreateTeamInviteRequest,
    meta?: { ipAddress?: string; now?: number }
  ): Promise<InviteDispatchResult> {
    const parsed = CreateTeamInviteRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }
    const input = parsed.data;
    const inst = this.requireAuthorizedInstitution(actor, input.institutionId);
    const nowMs = meta?.now ?? Date.now();

    this.syncExpiredInvites(input.institutionId, nowMs);

    // Prevent duplicate active member or pending invite for the same email
    const existingMember = this.findMemberByEmail(input.institutionId, input.email);
    if (existingMember && existingMember.status === 'active') {
      throw new AppError(
        `${input.email} is already an active member of this institution.`,
        409,
        'ALREADY_A_MEMBER'
      );
    }

    const existingPending = this.findPendingInviteByEmail(input.institutionId, input.email);
    if (existingPending) {
      throw new AppError(
        `A pending invite already exists for ${input.email}. Resend or revoke it first.`,
        409,
        'INVITE_ALREADY_PENDING'
      );
    }

    // Enforce institutional seat quota (active members + pending invites)
    const quota = this.computeSeatQuota(inst.id, inst.quotas.facultyMembersLimit);
    if (quota.limit !== -1 && quota.used + 1 > quota.limit) {
      throw new AppError(
        `Institution seat quota reached (${quota.used}/${quota.limit}). Deactivate unused members or upgrade plan.`,
        400,
        'SEAT_QUOTA_EXCEEDED'
      );
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashInviteToken(rawToken);
    const now = new Date(nowMs);
    const expiresAt = new Date(nowMs + input.expiresInDays * 24 * 60 * 60 * 1000);

    const record: StoredTeamInvite = {
      id: crypto.randomUUID(),
      institutionId: input.institutionId,
      email: input.email,
      name: input.name,
      department: input.department,
      role: input.role,
      tokenHash,
      status: 'pending',
      invitedBy: actor!.id,
      expiresAt,
      acceptedAt: null,
      acceptedByUserId: null,
      revokedAt: null,
      revokedBy: null,
      createdAt: now
    };

    this.invites.set(record.id, record);
    const inviteUrl = `${this.appUrl}/teams/invite/accept?token=${rawToken}`;

    this.auditStore.append({
      actorId: actor!.id,
      action: 'team_invite_created',
      entityType: 'team_invite',
      entityId: record.id,
      metadata: {
        institutionId: record.institutionId,
        email: record.email,
        role: record.role,
        expiresAt: record.expiresAt.toISOString()
      },
      ipAddress: meta?.ipAddress
    });

    await this.dispatchInviteEmail(record, inst.name, inviteUrl);

    return {
      invite: toInviteSummary(record),
      inviteUrl,
      token: rawToken
    };
  }

  /**
   * Bulk CSV invite import with strict preview and zero partial sends unless explicitly confirmed.
   */
  public async importBulkCsv(
    actor: UserContext | null | undefined,
    rawInput: BulkCsvInviteRequest,
    meta?: { ipAddress?: string; now?: number }
  ): Promise<BulkCsvCommitResult> {
    const parsed = BulkCsvInviteRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }
    const input = parsed.data;
    const inst = this.requireAuthorizedInstitution(actor, input.institutionId);
    const nowMs = meta?.now ?? Date.now();

    this.syncExpiredInvites(input.institutionId, nowMs);

    const existingEmails = new Set<string>();
    for (const m of this.members.values()) {
      if (m.institutionId === input.institutionId && m.status === 'active') {
        existingEmails.add(m.email.toLowerCase());
      }
    }
    for (const inv of this.invites.values()) {
      if (inv.institutionId === input.institutionId && inv.status === 'pending') {
        existingEmails.add(inv.email.toLowerCase());
      }
    }

    const csvParsed = parseTeamInviteCsv(input.csvContent, existingEmails);
    const quota = this.computeSeatQuota(inst.id, inst.quotas.facultyMembersLimit);
    const requested = csvParsed.validRows.length;
    const exceedsQuota = quota.limit !== -1 && quota.used + requested > quota.limit;

    const preview: BulkCsvPreviewReport = {
      totalRows: csvParsed.totalRows,
      validRows: csvParsed.validRows,
      errors: csvParsed.errors,
      duplicateEmails: csvParsed.duplicateEmails,
      seatQuota: {
        limit: quota.limit,
        used: quota.used,
        available: quota.available,
        requested,
        exceedsQuota
      },
      canCommit: requested > 0 && !exceedsQuota && (csvParsed.errors.length === 0 || input.allowPartial)
    };

    if (input.dryRun) {
      return { preview, sentCount: 0, invites: [] };
    }

    // Acceptance criterion: CSV with errors never sends partial invites without explicit confirmation
    if (csvParsed.errors.length > 0 && !input.allowPartial) {
      throw new AppError(
        `CSV contains ${csvParsed.errors.length} validation error(s). Fix errors or explicitly confirm allowPartial=true after preview.`,
        400,
        'CSV_VALIDATION_FAILED'
      );
    }

    if (requested === 0) {
      throw new AppError('CSV contains no valid invite rows to send.', 400, 'CSV_NO_VALID_ROWS');
    }

    if (exceedsQuota) {
      throw new AppError(
        `Batch requires ${requested} seat(s) but only ${quota.available} seat(s) remain in your plan quota.`,
        400,
        'SEAT_QUOTA_EXCEEDED'
      );
    }

    const invites: InviteDispatchResult[] = [];
    for (const row of csvParsed.validRows) {
      const dispatched = await this.createInvite(
        actor,
        {
          institutionId: input.institutionId,
          email: row.email,
          name: row.name,
          department: row.department,
          role: row.role,
          expiresInDays: input.expiresInDays
        },
        meta
      );
      invites.push(dispatched);
    }

    return {
      preview,
      sentCount: invites.length,
      invites
    };
  }

  /**
   * List invites for an institution (scoped strictly by RBAC + institutionId).
   */
  public listInvites(
    actor: UserContext | null | undefined,
    institutionId: string,
    status?: TeamInviteStatus
  ): TeamInviteSummary[] {
    this.requireAuthorizedInstitution(actor, institutionId);
    this.syncExpiredInvites(institutionId, Date.now());

    return Array.from(this.invites.values())
      .filter((inv) => inv.institutionId === institutionId && (!status || inv.status === status))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map(toInviteSummary);
  }

  /**
   * Resend a pending invite: rotates the token hash (invalidating the previous link) and resets expiry.
   */
  public async resendInvite(
    actor: UserContext | null | undefined,
    institutionId: string,
    inviteId: string,
    meta?: { ipAddress?: string; now?: number; expiresInDays?: number }
  ): Promise<InviteDispatchResult> {
    const inst = this.requireAuthorizedInstitution(actor, institutionId);
    const record = this.invites.get(inviteId);
    if (!record || record.institutionId !== institutionId) {
      throw new AppError('Invite not found.', 404, 'INVITE_NOT_FOUND');
    }
    if (record.status === 'accepted') {
      throw new AppError('Cannot resend an already accepted invite.', 409, 'INVITE_ALREADY_USED');
    }
    if (record.status === 'revoked') {
      throw new AppError('Cannot resend a revoked invite. Create a new invite instead.', 410, 'INVITE_REVOKED');
    }

    const nowMs = meta?.now ?? Date.now();
    const days = meta?.expiresInDays ?? 7;
    const rawToken = crypto.randomBytes(32).toString('hex');
    record.tokenHash = hashInviteToken(rawToken);
    record.status = 'pending';
    record.expiresAt = new Date(nowMs + days * 24 * 60 * 60 * 1000);

    const inviteUrl = `${this.appUrl}/teams/invite/accept?token=${rawToken}`;

    this.auditStore.append({
      actorId: actor!.id,
      action: 'team_invite_resent',
      entityType: 'team_invite',
      entityId: record.id,
      metadata: {
        institutionId: record.institutionId,
        email: record.email,
        expiresAt: record.expiresAt.toISOString()
      },
      ipAddress: meta?.ipAddress
    });

    await this.dispatchInviteEmail(record, inst.name, inviteUrl);

    return {
      invite: toInviteSummary(record),
      inviteUrl,
      token: rawToken
    };
  }

  /**
   * Revoke a pending invite immediately. Revoked links fail safely on acceptance.
   */
  public revokeInvite(
    actor: UserContext | null | undefined,
    institutionId: string,
    inviteId: string,
    meta?: { ipAddress?: string }
  ): TeamInviteSummary {
    this.requireAuthorizedInstitution(actor, institutionId);
    const record = this.invites.get(inviteId);
    if (!record || record.institutionId !== institutionId) {
      throw new AppError('Invite not found.', 404, 'INVITE_NOT_FOUND');
    }
    if (record.status === 'accepted') {
      throw new AppError('Cannot revoke an already accepted invite.', 409, 'INVITE_ALREADY_USED');
    }

    if (record.status !== 'revoked') {
      record.status = 'revoked';
      record.revokedAt = new Date();
      record.revokedBy = actor!.id;

      this.auditStore.append({
        actorId: actor!.id,
        action: 'team_invite_revoked',
        entityType: 'team_invite',
        entityId: record.id,
        metadata: { institutionId: record.institutionId, email: record.email },
        ipAddress: meta?.ipAddress
      });
    }

    return toInviteSummary(record);
  }

  /**
   * Accept a single-use invite token for an authenticated user (email or Google sign-in).
   * Enforces constant-time hash verification, email binding, expiry, revocation, and seat quota.
   */
  public acceptInvite(
    rawToken: string,
    acceptingUser: { id: string; email: string; name?: string },
    meta?: { ipAddress?: string; now?: number }
  ): { member: TeamMemberRecord; invite: TeamInviteSummary } {
    const trimmed = rawToken.trim();
    if (!trimmed) {
      throw new AppError('Invite token is required.', 400, 'INVITE_TOKEN_MISSING');
    }

    let matched: StoredTeamInvite | undefined;
    for (const candidate of this.invites.values()) {
      if (verifyInviteTokenHash(trimmed, candidate.tokenHash)) {
        matched = candidate;
        break;
      }
    }

    if (!matched) {
      throw new AppError('Invalid invite link.', 404, 'INVITE_INVALID');
    }

    if (matched.status === 'revoked') {
      throw new AppError('This invite link has been revoked by the institution admin.', 410, 'INVITE_REVOKED');
    }

    if (matched.status === 'accepted') {
      throw new AppError('This invite link has already been used.', 409, 'INVITE_ALREADY_USED');
    }

    const nowMs = meta?.now ?? Date.now();
    if (matched.expiresAt.getTime() <= nowMs) {
      matched.status = 'expired';
      throw new AppError('This invite link has expired. Ask your institution admin to resend it.', 410, 'INVITE_EXPIRED');
    }

    // OWASP A01: invite token is bound strictly to the invited email address
    if (acceptingUser.email.trim().toLowerCase() !== matched.email.toLowerCase()) {
      throw new AppError(
        'This invite was issued for a different email address. Sign in with the invited email.',
        403,
        'INVITE_EMAIL_MISMATCH'
      );
    }

    const inst = this.institutionEngine.getInstitution(matched.institutionId);
    if (!inst) {
      throw new AppError('Institution not found.', 404, 'INSTITUTION_NOT_FOUND');
    }

    // Re-check seat quota against active members (the pending invite itself converts into this seat)
    const activeMembers = this.countActiveMembers(matched.institutionId);
    if (inst.quotas.facultyMembersLimit !== -1 && activeMembers >= inst.quotas.facultyMembersLimit) {
      throw new AppError('Institution seat quota is full.', 400, 'SEAT_QUOTA_EXCEEDED');
    }

    // Reactivate if previously deactivated, else create new member record
    const existingMember = this.findMemberByEmail(matched.institutionId, matched.email);
    let member: TeamMemberRecord;

    if (existingMember) {
      existingMember.userId = acceptingUser.id;
      existingMember.name = acceptingUser.name?.trim() || matched.name;
      existingMember.department = matched.department;
      existingMember.role = matched.role;
      existingMember.status = 'active';
      existingMember.deactivatedAt = null;
      existingMember.deactivatedBy = null;
      member = existingMember;
    } else {
      member = {
        id: crypto.randomUUID(),
        institutionId: matched.institutionId,
        userId: acceptingUser.id,
        email: matched.email,
        name: acceptingUser.name?.trim() || matched.name,
        department: matched.department,
        role: matched.role,
        status: 'active',
        billingExempt: true,
        chaptersPreserved: true,
        joinedAt: new Date(nowMs).toISOString(),
        deactivatedAt: null,
        deactivatedBy: null
      };
      this.members.set(member.id, member);
    }

    matched.status = 'accepted';
    matched.acceptedAt = new Date(nowMs);
    matched.acceptedByUserId = acceptingUser.id;

    // Keep institution active seat count synced
    inst.quotas.facultyMembersCount = this.countActiveMembers(matched.institutionId);
    inst.updatedAt = new Date(nowMs).toISOString();

    this.auditStore.append({
      actorId: acceptingUser.id,
      action: 'team_invite_accepted',
      entityType: 'team_member',
      entityId: member.id,
      metadata: {
        institutionId: matched.institutionId,
        inviteId: matched.id,
        role: member.role
      },
      ipAddress: meta?.ipAddress
    });

    return {
      member: { ...member },
      invite: toInviteSummary(matched)
    };
  }

  /**
   * Search and filter team members for an institution.
   */
  public listMembers(
    actor: UserContext | null | undefined,
    rawQuery: TeamMembersQuery
  ): {
    data: TeamMemberRecord[];
    pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean };
    seatQuota: { limit: number; activeMembers: number; pendingInvites: number; available: number };
  } {
    const query = TeamMembersQuerySchema.parse(rawQuery);
    const inst = this.requireAuthorizedInstitution(actor, query.institutionId);
    this.syncExpiredInvites(query.institutionId, Date.now());

    let list = Array.from(this.members.values()).filter(
      (m) => m.institutionId === query.institutionId
    );

    if (query.q) {
      const needle = query.q.toLowerCase();
      list = list.filter((m) =>
        [m.name, m.email, m.department, m.role].join(' ').toLowerCase().includes(needle)
      );
    }

    if (query.role) {
      list = list.filter((m) => m.role === query.role);
    }

    if (query.status) {
      list = list.filter((m) => m.status === query.status);
    }

    if (query.department) {
      const deptNeedle = query.department.toLowerCase();
      list = list.filter((m) => m.department.toLowerCase().includes(deptNeedle));
    }

    list.sort((a, b) => a.name.localeCompare(b.name));

    const total = list.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);
    const start = (query.page - 1) * query.limit;
    const data = list.slice(start, start + query.limit).map((m) => ({ ...m }));

    const quota = this.computeSeatQuota(inst.id, inst.quotas.facultyMembersLimit);

    return {
      data,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
        hasNext: query.page < totalPages,
        hasPrev: query.page > 1
      },
      seatQuota: {
        limit: quota.limit,
        activeMembers: quota.activeMembers,
        pendingInvites: quota.pendingInvites,
        available: quota.available
      }
    };
  }

  /**
   * Update a member's team role or department. Prevents demoting the last active institution admin.
   */
  public updateMember(
    actor: UserContext | null | undefined,
    institutionId: string,
    memberId: string,
    rawInput: UpdateTeamMemberRequest,
    meta?: { ipAddress?: string }
  ): TeamMemberRecord {
    this.requireAuthorizedInstitution(actor, institutionId);
    const parsed = UpdateTeamMemberRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }

    const member = this.members.get(memberId);
    if (!member || member.institutionId !== institutionId) {
      throw new AppError('Team member not found.', 404, 'MEMBER_NOT_FOUND');
    }

    const nextRole = parsed.data.role ?? member.role;
    if (member.role === 'institution_admin' && nextRole !== 'institution_admin') {
      const activeAdmins = this.countActiveAdmins(institutionId);
      if (activeAdmins <= 1) {
        throw new AppError(
          'Cannot demote the last active institution admin.',
          400,
          'LAST_ADMIN_PROTECTED'
        );
      }
    }

    const previousRole = member.role;
    member.role = nextRole;
    if (parsed.data.department !== undefined) {
      member.department = parsed.data.department;
    }

    this.auditStore.append({
      actorId: actor!.id,
      action: 'team_member_updated',
      entityType: 'team_member',
      entityId: member.id,
      metadata: {
        institutionId,
        previousRole,
        newRole: member.role,
        department: member.department
      },
      ipAddress: meta?.ipAddress
    });

    return { ...member };
  }

  /**
   * Deactivate a member while preserving all of their authored chapters and freeing their seat.
   */
  public deactivateMember(
    actor: UserContext | null | undefined,
    institutionId: string,
    memberId: string,
    reason?: string,
    meta?: { ipAddress?: string }
  ): TeamMemberRecord {
    const inst = this.requireAuthorizedInstitution(actor, institutionId);
    const member = this.members.get(memberId);
    if (!member || member.institutionId !== institutionId) {
      throw new AppError('Team member not found.', 404, 'MEMBER_NOT_FOUND');
    }

    if (member.status === 'deactivated') {
      return { ...member };
    }

    if (member.role === 'institution_admin' && this.countActiveAdmins(institutionId) <= 1) {
      throw new AppError(
        'Cannot deactivate the last active institution admin.',
        400,
        'LAST_ADMIN_PROTECTED'
      );
    }

    member.status = 'deactivated';
    member.deactivatedAt = new Date().toISOString();
    member.deactivatedBy = actor!.id;
    member.chaptersPreserved = true;

    inst.quotas.facultyMembersCount = this.countActiveMembers(institutionId);
    inst.updatedAt = new Date().toISOString();

    this.auditStore.append({
      actorId: actor!.id,
      action: 'team_member_deactivated',
      entityType: 'team_member',
      entityId: member.id,
      metadata: {
        institutionId,
        email: member.email,
        chaptersPreserved: true,
        reason: reason?.trim() || 'Deactivated by institution admin'
      },
      ipAddress: meta?.ipAddress
    });

    return { ...member };
  }

  /**
   * Internal helper strictly for security tests to verify tokenHash never stores plaintext.
   */
  public _getStoredInviteForTesting(inviteId: string): StoredTeamInvite | undefined {
    return this.invites.get(inviteId);
  }

  private requireAuthorizedInstitution(actor: UserContext | null | undefined, institutionId: string) {
    if (!actor) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }

    if (!can(actor, 'institution.members.manage', { institutionId })) {
      throw new AppError(
        'Forbidden: Insufficient permissions to manage members for this institution.',
        403,
        'FORBIDDEN'
      );
    }

    const inst = this.institutionEngine.getInstitution(institutionId);
    if (!inst) {
      throw new AppError('Institution not found.', 404, 'INSTITUTION_NOT_FOUND');
    }

    if (inst.verificationStatus !== 'verified') {
      throw new AppError(
        'Institution must be verified before inviting team members.',
        403,
        'INSTITUTION_NOT_VERIFIED'
      );
    }

    return inst;
  }

  private syncExpiredInvites(institutionId: string, nowMs: number): void {
    for (const inv of this.invites.values()) {
      if (
        inv.institutionId === institutionId &&
        inv.status === 'pending' &&
        inv.expiresAt.getTime() <= nowMs
      ) {
        inv.status = 'expired';
      }
    }
  }

  private countActiveMembers(institutionId: string): number {
    let count = 0;
    for (const m of this.members.values()) {
      if (m.institutionId === institutionId && m.status === 'active') count++;
    }
    return count;
  }

  private countActiveAdmins(institutionId: string): number {
    let count = 0;
    for (const m of this.members.values()) {
      if (
        m.institutionId === institutionId &&
        m.status === 'active' &&
        m.role === 'institution_admin'
      ) {
        count++;
      }
    }
    return count;
  }

  private countPendingInvites(institutionId: string): number {
    let count = 0;
    for (const inv of this.invites.values()) {
      if (inv.institutionId === institutionId && inv.status === 'pending') count++;
    }
    return count;
  }

  private computeSeatQuota(institutionId: string, limit: number) {
    const activeMembers = this.countActiveMembers(institutionId);
    const pendingInvites = this.countPendingInvites(institutionId);
    const used = activeMembers + pendingInvites;
    const available = limit === -1 ? -1 : Math.max(0, limit - used);
    return { limit, activeMembers, pendingInvites, used, available };
  }

  private findMemberByEmail(institutionId: string, email: string): TeamMemberRecord | undefined {
    const needle = email.toLowerCase();
    for (const m of this.members.values()) {
      if (m.institutionId === institutionId && m.email.toLowerCase() === needle) return m;
    }
    return undefined;
  }

  private findPendingInviteByEmail(institutionId: string, email: string): StoredTeamInvite | undefined {
    const needle = email.toLowerCase();
    for (const inv of this.invites.values()) {
      if (
        inv.institutionId === institutionId &&
        inv.status === 'pending' &&
        inv.email.toLowerCase() === needle
      ) {
        return inv;
      }
    }
    return undefined;
  }

  private async dispatchInviteEmail(
    invite: StoredTeamInvite,
    institutionName: string,
    inviteUrl: string
  ): Promise<void> {
    try {
      await notify({
        userId: invite.email,
        userEmail: invite.email,
        userName: invite.name,
        event: 'auth.verify_email',
        category: 'security',
        title: `Invitation to join ${institutionName} on WAIMS`,
        message: `You have been invited as ${invite.role} in ${invite.department}. Accept your single-use invite before ${invite.expiresAt.toISOString()}: ${inviteUrl}`,
        actionUrl: inviteUrl,
        channels: ['email']
      });
    } catch {
      // Email transport errors do not roll back persisted invite records
    }
  }
}

export const defaultTeamInviteEngine = new TeamInviteEngine();
