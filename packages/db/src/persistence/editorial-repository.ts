import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { AppError, type UserRole } from '@waims/types';
import { logAuditEvent } from '../audit';
import { createDbClient, type DbClient } from '../index';
import {
  editorialDecisions,
  reviewAssignments,
  reviewComments,
  submissions
} from '../schema/workflow';

export interface PersistentSubmissionRow {
  id: string;
  publicationId: string;
  publicationType: string;
  authorId: string;
  status: string;
  submittedAt: Date;
  updatedAt: Date;
}

export interface PersistentAssignmentRow {
  id: string;
  submissionId: string;
  reviewerId: string;
  status: string;
  assignedAt: Date;
  dueAt: Date;
  completedAt: Date | null;
}

export interface PersistentCommentRow {
  id: string;
  reviewAssignmentId: string;
  authorVisible: boolean;
  commentText: string;
  recommendation: string;
  submittedAt: Date;
}

export interface PersistentDecisionRow {
  id: string;
  submissionId: string;
  editorId: string;
  decision: string;
  rationale: string | null;
  decidedAt: Date;
}

export interface EditorialPersistenceDriver {
  insertSubmission(row: Omit<PersistentSubmissionRow, 'submittedAt' | 'updatedAt'>): Promise<PersistentSubmissionRow>;
  findSubmissionById(id: string): Promise<PersistentSubmissionRow | null>;
  listSubmissions(): Promise<PersistentSubmissionRow[]>;
  updateSubmissionStatus(id: string, status: string): Promise<PersistentSubmissionRow | null>;
  insertAssignment(row: Omit<PersistentAssignmentRow, 'assignedAt' | 'completedAt'>): Promise<PersistentAssignmentRow>;
  listAssignmentsBySubmission(submissionId: string): Promise<PersistentAssignmentRow[]>;
  listAssignmentsByReviewer(reviewerId: string): Promise<PersistentAssignmentRow[]>;
  insertComment(row: Omit<PersistentCommentRow, 'submittedAt'>): Promise<PersistentCommentRow>;
  listCommentsByAssignment(assignmentId: string): Promise<PersistentCommentRow[]>;
  insertDecision(row: Omit<PersistentDecisionRow, 'decidedAt'>): Promise<PersistentDecisionRow>;
  listDecisionsBySubmission(submissionId: string): Promise<PersistentDecisionRow[]>;
}

/**
 * Real PostgreSQL + Drizzle ORM driver for Editorial Submissions & Peer Review (Queue v5 Item 3).
 */
export class DrizzleEditorialPersistenceDriver implements EditorialPersistenceDriver {
  constructor(private readonly db: DbClient) {}

  public async insertSubmission(row: Omit<PersistentSubmissionRow, 'submittedAt' | 'updatedAt'>) {
    const res = await this.db.insert(submissions).values(row).returning();
    return res[0]!;
  }

  public async findSubmissionById(id: string) {
    const res = await this.db.select().from(submissions).where(eq(submissions.id, id)).limit(1);
    return res[0] ?? null;
  }

  public async listSubmissions() {
    return this.db.select().from(submissions).orderBy(desc(submissions.updatedAt));
  }

  public async updateSubmissionStatus(id: string, status: string) {
    const res = await this.db
      .update(submissions)
      .set({ status, updatedAt: new Date() })
      .where(eq(submissions.id, id))
      .returning();
    return res[0] ?? null;
  }

  public async insertAssignment(row: Omit<PersistentAssignmentRow, 'assignedAt' | 'completedAt'>) {
    const res = await this.db.insert(reviewAssignments).values(row).returning();
    return res[0]!;
  }

  public async listAssignmentsBySubmission(submissionId: string) {
    return this.db
      .select()
      .from(reviewAssignments)
      .where(eq(reviewAssignments.submissionId, submissionId));
  }

  public async listAssignmentsByReviewer(reviewerId: string) {
    return this.db
      .select()
      .from(reviewAssignments)
      .where(eq(reviewAssignments.reviewerId, reviewerId));
  }

  public async insertComment(row: Omit<PersistentCommentRow, 'submittedAt'>) {
    const res = await this.db.insert(reviewComments).values(row).returning();
    return res[0]!;
  }

  public async listCommentsByAssignment(assignmentId: string) {
    return this.db
      .select()
      .from(reviewComments)
      .where(eq(reviewComments.reviewAssignmentId, assignmentId));
  }

  public async insertDecision(row: Omit<PersistentDecisionRow, 'decidedAt'>) {
    const res = await this.db.insert(editorialDecisions).values(row).returning();
    return res[0]!;
  }

  public async listDecisionsBySubmission(submissionId: string) {
    return this.db
      .select()
      .from(editorialDecisions)
      .where(eq(editorialDecisions.submissionId, submissionId));
  }
}

export interface EditorialActor {
  id: string;
  role: UserRole;
}

const EDITORIAL_STAFF: ReadonlySet<UserRole> = new Set(['admin', 'super_admin']);

/**
 * Persistent Editorial & Peer Review Repository with OWASP A01 resource-level access control.
 * - Authors see only their own submissions (404 on others).
 * - Proofreaders see only submissions assigned to them (404 on unassigned).
 * - Admins/Super Admins manage assignments and editorial decisions.
 */
export class PostgresEditorialRepository {
  constructor(private readonly driver: EditorialPersistenceDriver) {}

  public async createSubmission(
    actor: EditorialActor,
    input: { publicationId: string; publicationType?: 'chapter' | 'article' | 'white_paper' }
  ): Promise<PersistentSubmissionRow> {
    if (actor.role === 'reader') {
      throw new AppError('Forbidden: readers cannot submit manuscripts', 403, 'FORBIDDEN');
    }
    return this.driver.insertSubmission({
      id: crypto.randomUUID(),
      publicationId: input.publicationId,
      publicationType: input.publicationType ?? 'chapter',
      authorId: actor.id,
      status: 'pending'
    });
  }

  public async listVisibleSubmissions(actor: EditorialActor): Promise<PersistentSubmissionRow[]> {
    const all = await this.driver.listSubmissions();
    if (EDITORIAL_STAFF.has(actor.role)) {
      return all;
    }
    if (actor.role === 'proofreader' || actor.role === 'junior_editor' || actor.role === 'senior_editor') {
      const assigned = await this.driver.listAssignmentsByReviewer(actor.id);
      const allowedIds = new Set(assigned.map((a) => a.submissionId));
      return all.filter((s) => allowedIds.has(s.id));
    }
    return all.filter((s) => s.authorId === actor.id);
  }

  public async getSubmission(actor: EditorialActor, submissionId: string): Promise<PersistentSubmissionRow> {
    const sub = await this.driver.findSubmissionById(submissionId);
    if (!sub) {
      throw new AppError('Submission not found', 404, 'SUBMISSION_NOT_FOUND');
    }
    if (EDITORIAL_STAFF.has(actor.role) || sub.authorId === actor.id) {
      return sub;
    }
    if (actor.role === 'proofreader' || actor.role === 'junior_editor' || actor.role === 'senior_editor') {
      const assignments = await this.driver.listAssignmentsBySubmission(submissionId);
      if (assignments.some((a) => a.reviewerId === actor.id)) {
        return sub;
      }
    }
    throw new AppError('Submission not found', 404, 'SUBMISSION_NOT_FOUND');
  }

  public async assignReviewer(
    actor: EditorialActor,
    submissionId: string,
    reviewerId: string,
    dueAt: Date
  ): Promise<PersistentAssignmentRow> {
    if (!EDITORIAL_STAFF.has(actor.role)) {
      throw new AppError('Forbidden: only editorial admins can assign reviewers', 403, 'FORBIDDEN');
    }
    const sub = await this.driver.findSubmissionById(submissionId);
    if (!sub) {
      throw new AppError('Submission not found', 404, 'SUBMISSION_NOT_FOUND');
    }

    const assignment = await this.driver.insertAssignment({
      id: crypto.randomUUID(),
      submissionId,
      reviewerId,
      status: 'assigned',
      dueAt
    });
    await this.driver.updateSubmissionStatus(submissionId, 'in_review');
    return assignment;
  }

  public async addReviewComment(
    actor: EditorialActor,
    submissionId: string,
    input: { commentText: string; recommendation: string; authorVisible?: boolean }
  ): Promise<PersistentCommentRow> {
    const assignments = await this.driver.listAssignmentsBySubmission(submissionId);
    const mine = assignments.find((a) => a.reviewerId === actor.id);
    if (!mine && !EDITORIAL_STAFF.has(actor.role)) {
      throw new AppError('Forbidden: you are not assigned to review this submission', 403, 'FORBIDDEN');
    }
    const assignmentId = mine?.id ?? assignments[0]?.id;
    if (!assignmentId) {
      throw new AppError('No active review assignment for this submission', 409, 'NO_ASSIGNMENT');
    }

    return this.driver.insertComment({
      id: crypto.randomUUID(),
      reviewAssignmentId: assignmentId,
      authorVisible: input.authorVisible ?? true,
      commentText: input.commentText.trim(),
      recommendation: input.recommendation
    });
  }

  public async recordDecision(
    actor: EditorialActor,
    submissionId: string,
    input: { decision: 'accepted' | 'rejected' | 'revisions_required'; rationale?: string }
  ): Promise<{ submission: PersistentSubmissionRow; decision: PersistentDecisionRow }> {
    if (!EDITORIAL_STAFF.has(actor.role)) {
      throw new AppError('Forbidden: only editorial admins can record decisions', 403, 'FORBIDDEN');
    }
    const sub = await this.driver.findSubmissionById(submissionId);
    if (!sub) {
      throw new AppError('Submission not found', 404, 'SUBMISSION_NOT_FOUND');
    }

    const decision = await this.driver.insertDecision({
      id: crypto.randomUUID(),
      submissionId,
      editorId: actor.id,
      decision: input.decision,
      rationale: input.rationale ?? null
    });

    const nextStatus =
      input.decision === 'revisions_required' ? 'revisions_requested' : input.decision;
    const updated = (await this.driver.updateSubmissionStatus(submissionId, nextStatus))!;

    await logAuditEvent({
      userId: actor.id,
      action: 'editorial_decision',
      resourceType: 'submission',
      resourceId: submissionId,
      details: { decision: input.decision }
    });

    return { submission: updated, decision };
  }
}

export function createPostgresEditorialRepository(
  connectionString?: string
): PostgresEditorialRepository {
  const url = (connectionString ?? process.env.DATABASE_URL)?.trim();
  if (!url) {
    throw new AppError(
      'DATABASE_URL is required for PostgreSQL editorial persistence',
      500,
      'MISSING_DATABASE_URL'
    );
  }
  return new PostgresEditorialRepository(new DrizzleEditorialPersistenceDriver(createDbClient(url)));
}
