import { randomUUID } from 'node:crypto';
import {
  AppError,
  RecordTeamBookDecisionRequestSchema,
  SubmitTeamBookRequestSchema,
  type RecordTeamBookDecisionRequest,
  type SubmitTeamBookRequest,
  type SubmittedChapterSnapshot,
  type TeamBookReadinessResult,
  type TeamBookSubmissionRecord,
  type TeamBookSubmissionStatus,
  type UserRole
} from '@waims/types';
import { defaultAuditStore, type InMemoryAuditStore } from '../audit';
import { defaultInstitutionEngine, type InstitutionEngine } from '../institutions/index';
import { NotificationService } from '../notifications/service';

export interface SubmissionActor {
  id: string;
  role: UserRole;
  email: string;
  name?: string;
}

const ALLOWED_DECISION_TRANSITIONS: Record<TeamBookSubmissionStatus, TeamBookSubmissionStatus[]> = {
  submitted: ['in_review', 'revisions_requested', 'accepted', 'rejected'],
  in_review: ['revisions_requested', 'accepted', 'rejected'],
  revisions_requested: ['submitted'],
  accepted: [],
  rejected: []
};

function isWaimsReviewer(role: UserRole): boolean {
  return (
    role === 'super_admin' ||
    role === 'admin' ||
    role === 'proofreader' ||
    role === 'qrate_assessor'
  );
}

function cloneSubmission(rec: TeamBookSubmissionRecord): TeamBookSubmissionRecord {
  return {
    ...rec,
    chapters: rec.chapters.map((c) => ({ ...c })),
    decisionHistory: rec.decisionHistory.map((d) => ({
      ...d,
      chapterFeedback: d.chapterFeedback?.map((f) => ({ ...f }))
    }))
  };
}

/**
 * Evaluates Level-3 submission readiness: EVERY chapter must be institution-approved.
 */
export function evaluateTeamBookReadiness(
  chapters: SubmittedChapterSnapshot[]
): TeamBookReadinessResult {
  const unapprovedChapterIds = chapters
    .filter((c) => !c.institutionApproved)
    .map((c) => c.chapterId);
  const totalPages = chapters.reduce((sum, c) => sum + c.pageCount, 0);
  const reasons: string[] = [];

  if (chapters.length === 0) {
    reasons.push('At least one chapter is required before submitting a team book.');
  }
  if (unapprovedChapterIds.length > 0) {
    reasons.push(
      `${unapprovedChapterIds.length} chapter(s) are not yet approved by the institution admin.`
    );
  }

  return {
    ready: chapters.length > 0 && unapprovedChapterIds.length === 0,
    totalChapters: chapters.length,
    approvedChapters: chapters.length - unapprovedChapterIds.length,
    unapprovedChapterIds,
    totalPages,
    reasons
  };
}

/**
 * Level-3 Team Book Submission Engine (P4-T05).
 * Starts completely empty (no fabricated submissions).
 */
export class TeamBookSubmissionEngine {
  private submissions: Map<string, TeamBookSubmissionRecord> = new Map();
  private byTeamBookId: Map<string, string> = new Map();
  private counter = 0;
  private readonly institutionEngine: InstitutionEngine;
  private readonly auditStore: InMemoryAuditStore;

  constructor(
    institutionEngine: InstitutionEngine = defaultInstitutionEngine,
    auditStore: InMemoryAuditStore = defaultAuditStore
  ) {
    this.institutionEngine = institutionEngine;
    this.auditStore = auditStore;
  }

  public reset(): void {
    this.submissions.clear();
    this.byTeamBookId.clear();
    this.counter = 0;
  }

  private isInstitutionAdmin(actor: SubmissionActor, institutionId: string): boolean {
    const inst = this.institutionEngine.getInstitution(institutionId);
    if (!inst) return false;
    if (inst.billingOwnerId === actor.id) return true;
    const members = this.institutionEngine.getFacultyMembers(institutionId);
    return members.some(
      (m) => m.userId === actor.id && m.status === 'active' && m.role === 'admin'
    );
  }

  private canViewSubmission(actor: SubmissionActor, sub: TeamBookSubmissionRecord): boolean {
    if (isWaimsReviewer(actor.role)) return true;
    return this.isInstitutionAdmin(actor, sub.institutionId);
  }

  public async submitTeamBook(
    actor: SubmissionActor,
    rawInput: SubmitTeamBookRequest,
    meta?: { ipAddress?: string; nowMs?: number }
  ): Promise<TeamBookSubmissionRecord> {
    const parsed = SubmitTeamBookRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }

    const input = parsed.data;
    const inst = this.institutionEngine.getInstitution(input.institutionId);
    if (!inst) {
      throw new AppError(`Institution '${input.institutionId}' not found.`, 404, 'INSTITUTION_NOT_FOUND');
    }
    if (inst.verificationStatus !== 'verified') {
      throw new AppError(
        'Only verified institutions can submit team books to WAIMS.',
        403,
        'INSTITUTION_UNVERIFIED'
      );
    }

    // OWASP A01: only institution admins of this institution can submit
    if (!this.isInstitutionAdmin(actor, input.institutionId)) {
      throw new AppError(
        'Only institution administrators of this institution can submit a team book.',
        403,
        'FORBIDDEN'
      );
    }

    // Readiness gate: NEVER allow submission if any chapter is unapproved
    const readiness = evaluateTeamBookReadiness(input.chapters);
    if (!readiness.ready) {
      throw new AppError(
        readiness.reasons.join(' '),
        409,
        'UNAPPROVED_CHAPTERS'
      );
    }

    const nowIso = new Date(meta?.nowMs ?? Date.now()).toISOString();
    const existingId = this.byTeamBookId.get(input.teamBookId);
    if (existingId) {
      const existing = this.submissions.get(existingId)!;
      if (existing.institutionId !== input.institutionId) {
        throw new AppError('Team book belongs to another institution.', 403, 'FORBIDDEN');
      }
      if (existing.status !== 'revisions_requested') {
        throw new AppError(
          `Team book is already in '${existing.status}' state and cannot be resubmitted.`,
          409,
          'ALREADY_SUBMITTED'
        );
      }

      const prev = existing.status;
      existing.submissionVersion += 1;
      existing.status = 'submitted';
      existing.chapters = input.chapters.map((c) => ({ ...c }));
      existing.totalChapters = readiness.totalChapters;
      existing.totalPages = readiness.totalPages;
      existing.notes = input.notes;
      existing.updatedAt = nowIso;
      existing.decisionHistory.push({
        from: prev,
        to: 'submitted',
        actorId: actor.id,
        actorRole: actor.role,
        notes: input.notes ?? `Resubmitted v${existing.submissionVersion}`,
        decidedAt: nowIso
      });

      this.auditStore.append({
        actorId: actor.id,
        action: 'team_book_submitted',
        entityType: 'team_book_submission',
        entityId: existing.id,
        metadata: {
          teamBookId: existing.teamBookId,
          version: existing.submissionVersion,
          totalChapters: existing.totalChapters
        },
        ipAddress: meta?.ipAddress
      });

      await NotificationService.notify({
        userId: actor.id,
        userEmail: inst.contactEmail,
        userName: inst.name,
        event: 'editorial.status_changed',
        category: 'editorial',
        title: `Team book resubmitted (${existing.submissionNumber} v${existing.submissionVersion})`,
        message: `"${existing.bookTitle}" has been resubmitted for WAIMS editorial review & Qrate. Proofreading is included in your institutional plan.`,
        actionUrl: `/admin/institutions/${existing.institutionId}/submissions/${existing.id}`,
        actionLabel: 'Track submission',
        channels: ['email', 'in_app']
      });

      return cloneSubmission(existing);
    }

    this.counter += 1;
    const record: TeamBookSubmissionRecord = {
      id: randomUUID(),
      submissionNumber: `WAIMS-TBS-${String(this.counter).padStart(4, '0')}`,
      teamBookId: input.teamBookId,
      institutionId: input.institutionId,
      institutionName: inst.name,
      bookTitle: input.bookTitle,
      theme: input.theme,
      submittedBy: actor.id,
      submittedByEmail: actor.email,
      submissionVersion: 1,
      status: 'submitted',
      proofreadingIncluded: true,
      totalChapters: readiness.totalChapters,
      totalPages: readiness.totalPages,
      chapters: input.chapters.map((c) => ({ ...c })),
      notes: input.notes,
      decisionHistory: [],
      submittedAt: nowIso,
      updatedAt: nowIso
    };

    this.submissions.set(record.id, record);
    this.byTeamBookId.set(record.teamBookId, record.id);

    this.auditStore.append({
      actorId: actor.id,
      action: 'team_book_submitted',
      entityType: 'team_book_submission',
      entityId: record.id,
      metadata: {
        submissionNumber: record.submissionNumber,
        teamBookId: record.teamBookId,
        institutionId: record.institutionId,
        totalChapters: record.totalChapters,
        totalPages: record.totalPages,
        proofreadingIncluded: true
      },
      ipAddress: meta?.ipAddress
    });

    await NotificationService.notify({
      userId: actor.id,
      userEmail: inst.contactEmail,
      userName: inst.name,
      event: 'editorial.status_changed',
      category: 'editorial',
      title: `Team book submitted to WAIMS (${record.submissionNumber})`,
      message: `"${record.bookTitle}" (${record.totalChapters} approved chapters, ${record.totalPages} pages) is now queued for WAIMS Level-3 review and Qrate. Proofreading is included in your plan.`,
      actionUrl: `/admin/institutions/${record.institutionId}/submissions/${record.id}`,
      actionLabel: 'Track submission',
      channels: ['email', 'in_app']
    });

    return cloneSubmission(record);
  }

  public async recordWaimsDecision(
    actor: SubmissionActor,
    submissionId: string,
    rawInput: RecordTeamBookDecisionRequest,
    meta?: { ipAddress?: string; nowMs?: number }
  ): Promise<TeamBookSubmissionRecord> {
    if (!isWaimsReviewer(actor.role)) {
      throw new AppError(
        'Only WAIMS editorial reviewers or admins can record book submission decisions.',
        403,
        'FORBIDDEN'
      );
    }

    const sub = this.submissions.get(submissionId);
    if (!sub) {
      throw new AppError(`Submission '${submissionId}' not found.`, 404, 'SUBMISSION_NOT_FOUND');
    }

    const parsed = RecordTeamBookDecisionRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }

    const input = parsed.data;
    const allowed = ALLOWED_DECISION_TRANSITIONS[sub.status];
    if (!allowed.includes(input.status)) {
      throw new AppError(
        `Invalid decision transition from '${sub.status}' to '${input.status}'.`,
        409,
        'INVALID_TRANSITION'
      );
    }

    if (input.chapterQrateUpdates) {
      for (const upd of input.chapterQrateUpdates) {
        const ch = sub.chapters.find((c) => c.chapterId === upd.chapterId);
        if (ch) {
          ch.qrateAssessmentId = upd.qrateAssessmentId;
          ch.qrateBand = upd.qrateBand;
          ch.qrateScore = upd.qrateScore;
        }
      }
    }

    const nowIso = new Date(meta?.nowMs ?? Date.now()).toISOString();
    const prev = sub.status;
    sub.status = input.status;
    sub.updatedAt = nowIso;
    sub.decisionHistory.push({
      from: prev,
      to: input.status,
      actorId: actor.id,
      actorRole: actor.role,
      notes: input.notes,
      chapterFeedback: input.chapterFeedback,
      decidedAt: nowIso
    });

    this.auditStore.append({
      actorId: actor.id,
      action: 'team_book_submission_decision',
      entityType: 'team_book_submission',
      entityId: sub.id,
      metadata: {
        submissionNumber: sub.submissionNumber,
        from: prev,
        to: input.status,
        notes: input.notes
      },
      ipAddress: meta?.ipAddress
    });

    const inst = this.institutionEngine.getInstitution(sub.institutionId);
    await NotificationService.notify({
      userId: sub.submittedBy,
      userEmail: inst?.contactEmail ?? sub.submittedByEmail,
      userName: sub.institutionName,
      event: 'editorial.status_changed',
      category: 'editorial',
      title: `WAIMS Review Update (${sub.submissionNumber}): ${input.status.replace(/_/g, ' ')}`,
      message: `Your submitted team book "${sub.bookTitle}" moved from ${prev} to ${input.status}.${input.notes ? ` Reviewer notes: ${input.notes}` : ''}`,
      actionUrl: `/admin/institutions/${sub.institutionId}/submissions/${sub.id}`,
      actionLabel: 'View decision',
      channels: ['email', 'in_app']
    });

    return cloneSubmission(sub);
  }

  public getSubmission(actor: SubmissionActor, submissionId: string): TeamBookSubmissionRecord {
    const sub = this.submissions.get(submissionId);
    if (!sub) {
      throw new AppError(`Submission '${submissionId}' not found.`, 404, 'SUBMISSION_NOT_FOUND');
    }
    if (!this.canViewSubmission(actor, sub)) {
      throw new AppError('You do not have access to this team book submission.', 403, 'FORBIDDEN');
    }
    return cloneSubmission(sub);
  }

  public listSubmissions(
    actor: SubmissionActor,
    filter?: { institutionId?: string; status?: TeamBookSubmissionStatus }
  ): TeamBookSubmissionRecord[] {
    return Array.from(this.submissions.values())
      .filter((sub) => {
        if (!this.canViewSubmission(actor, sub)) return false;
        if (filter?.institutionId && sub.institutionId !== filter.institutionId) return false;
        if (filter?.status && sub.status !== filter.status) return false;
        return true;
      })
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
      .map(cloneSubmission);
  }
}

export const defaultTeamBookSubmissionEngine = new TeamBookSubmissionEngine();
