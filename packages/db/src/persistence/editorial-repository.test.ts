import { describe, it, expect } from 'vitest';
import {
  PostgresEditorialRepository,
  type EditorialPersistenceDriver,
  type PersistentAssignmentRow,
  type PersistentCommentRow,
  type PersistentDecisionRow,
  type PersistentSubmissionRow
} from './editorial-repository';

class SimulatedEditorialDriver implements EditorialPersistenceDriver {
  public subs = new Map<string, PersistentSubmissionRow>();
  public assignments: PersistentAssignmentRow[] = [];
  public comments: PersistentCommentRow[] = [];
  public decisions: PersistentDecisionRow[] = [];

  public async insertSubmission(row: Omit<PersistentSubmissionRow, 'submittedAt' | 'updatedAt'>) {
    const now = new Date();
    const created: PersistentSubmissionRow = { ...row, submittedAt: now, updatedAt: now };
    this.subs.set(created.id, created);
    return { ...created };
  }
  public async findSubmissionById(id: string) {
    const s = this.subs.get(id);
    return s ? { ...s } : null;
  }
  public async listSubmissions() {
    return Array.from(this.subs.values());
  }
  public async updateSubmissionStatus(id: string, status: string) {
    const s = this.subs.get(id);
    if (!s) return null;
    const updated = { ...s, status, updatedAt: new Date() };
    this.subs.set(id, updated);
    return { ...updated };
  }
  public async insertAssignment(row: Omit<PersistentAssignmentRow, 'assignedAt' | 'completedAt'>) {
    const created: PersistentAssignmentRow = { ...row, assignedAt: new Date(), completedAt: null };
    this.assignments.push(created);
    return { ...created };
  }
  public async listAssignmentsBySubmission(submissionId: string) {
    return this.assignments.filter((a) => a.submissionId === submissionId);
  }
  public async listAssignmentsByReviewer(reviewerId: string) {
    return this.assignments.filter((a) => a.reviewerId === reviewerId);
  }
  public async insertComment(row: Omit<PersistentCommentRow, 'submittedAt'>) {
    const created: PersistentCommentRow = { ...row, submittedAt: new Date() };
    this.comments.push(created);
    return { ...created };
  }
  public async listCommentsByAssignment(assignmentId: string) {
    return this.comments.filter((c) => c.reviewAssignmentId === assignmentId);
  }
  public async insertDecision(row: Omit<PersistentDecisionRow, 'decidedAt'>) {
    const created: PersistentDecisionRow = { ...row, decidedAt: new Date() };
    this.decisions.push(created);
    return { ...created };
  }
  public async listDecisionsBySubmission(submissionId: string) {
    return this.decisions.filter((d) => d.submissionId === submissionId);
  }
}

describe('PostgresEditorialRepository (Queue v5 Item 3 — Editorial Persistence)', () => {
  it('persists submissions, reviewer assignments, comments & decisions across restarts with strict A01 404 isolation', async () => {
    const sharedDb = new SimulatedEditorialDriver();
    const repo = new PostgresEditorialRepository(sharedDb);

    const authorA = { id: 'author-a', role: 'author' as const };
    const authorB = { id: 'author-b', role: 'author' as const };
    const reviewer1 = { id: 'rev-1', role: 'proofreader' as const };
    const reviewer2 = { id: 'rev-2', role: 'proofreader' as const };
    const editor = { id: 'admin-1', role: 'admin' as const };

    const sub = await repo.createSubmission(authorA, { publicationId: 'book-1', publicationType: 'chapter' });

    // Author B & unassigned proofreader both get 404 (no existence leak)
    await expect(repo.getSubmission(authorB, sub.id)).rejects.toMatchObject({ statusCode: 404 });
    await expect(repo.getSubmission(reviewer1, sub.id)).rejects.toMatchObject({ statusCode: 404 });

    // Assign reviewer1 -> reviewer1 sees it, reviewer2 still gets 404
    await repo.assignReviewer(editor, sub.id, reviewer1.id, new Date(Date.now() + 7 * 86400_000));
    const restartedRepo = new PostgresEditorialRepository(sharedDb);

    expect((await restartedRepo.getSubmission(reviewer1, sub.id)).status).toBe('in_review');
    await expect(restartedRepo.getSubmission(reviewer2, sub.id)).rejects.toMatchObject({ statusCode: 404 });

    // Assigned reviewer adds comment; unassigned reviewer blocked
    await restartedRepo.addReviewComment(reviewer1, sub.id, {
      commentText: 'Strong methodology; minor citation formatting fixes needed.',
      recommendation: 'minor_revision'
    });
    await expect(
      restartedRepo.addReviewComment(reviewer2, sub.id, { commentText: 'Sneak', recommendation: 'reject' })
    ).rejects.toMatchObject({ statusCode: 403 });

    // Editor records final acceptance -> persists across restart
    const result = await restartedRepo.recordDecision(editor, sub.id, {
      decision: 'accepted',
      rationale: 'Meets WAIMS academic rubric.'
    });
    expect(result.submission.status).toBe('accepted');
    expect((await new PostgresEditorialRepository(sharedDb).getSubmission(authorA, sub.id)).status).toBe('accepted');
  });
});
