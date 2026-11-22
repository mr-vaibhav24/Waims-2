import { can, type UserRole } from '@waims/types';
import crypto from 'node:crypto';
import {
  type Submission,
  type SubmissionStatus,
  type ReviewComment,
  type EditorialDecision,
  type CreateSubmissionRequest,
  type AddReviewCommentRequest,
} from '@waims/types';
import { AutomatedChecksEngine } from './checks';
import { logAuditEvent } from '../audit';
import { NotificationService } from '../notifications';

export class EditorialWorkflowStore {
  private submissions = new Map<string, Submission>();
  private comments = new Map<string, ReviewComment>();
  private submissionComments = new Map<string, string[]>(); // submissionId -> commentIds[]
  private decisions = new Map<string, EditorialDecision>(); // submissionId -> decision

  /**
   * Submits a manuscript for editorial review.
   * Locks the submission content at version 1 and triggers automated checks.
   */
  public async createSubmission(
    req: CreateSubmissionRequest,
    author: { id: string; name: string; role: string }
  ): Promise<Submission> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    // Run automated checks job (grammar, similarity, AI %, length)
    const automatedChecks = AutomatedChecksEngine.runChecks(
      req.contentText,
      req.publicationType
    );

    const submission: Submission = {
      id,
      publicationId: req.publicationId,
      publicationType: req.publicationType,
      title: req.title,
      authorId: author.id,
      authorName: author.name,
      status: 'submitted',
      lockedVersion: 1,
      lockedContentText: req.contentText,
      lockedContentJson: req.contentJson,
      automatedChecks,
      submittedAt: now,
      updatedAt: now,
    };

    this.submissions.set(id, submission);

    // Audit logging for submission creation
    await logAuditEvent({
      userId: author.id,
      action: 'editorial_decision',
      resourceType: 'submission',
      resourceId: id,
      details: {
        action: 'submission_created',
        lockedVersion: 1,
        title: req.title,
        publicationType: req.publicationType,
        wordCount: automatedChecks.wordCount,
        checksStatus: automatedChecks.status,
      },
    });

    // Notify author of receipt
    await NotificationService.notify({
      userId: author.id,
      userEmail: `${author.id}@waims.org`,
      userName: author.name,
      event: 'editorial.status_changed',
      category: 'editorial',
      title: `Submission Received: ${req.title}`,
      message: `Your submission for "${req.title}" has been successfully locked at Version 1. Automated checks have commenced.`,
      actionUrl: `/admin/submissions/${id}`,
    });

    return submission;
  }

  /**
   * Retrieves a submission by ID.
   */
  public getSubmission(id: string): Submission | undefined {
    return this.submissions.get(id);
  }

  /**
   * Deletes or withdraws a submission (author or admin only).
   */
  public deleteSubmission(
    id: string,
    actor: { id: string; role: string }
  ): boolean {
    const sub = this.submissions.get(id);
    if (!sub) return false;
    if (sub.authorId !== actor.id && actor.role !== 'admin' && actor.role !== 'super_admin') {
      return false;
    }
    this.submissions.delete(id);
    this.submissionComments.delete(id);
    this.decisions.delete(id);
    return true;
  }

  /**
   * Lists submissions with security isolation (Security A01: proofreaders only see assigned items).
   */
  /** QC (A01, deny by default): author, assigned reviewer, or staff who may review any submission. */
  public canView(sub: Submission, user: { id: string; role: string }): boolean {
    if (sub.authorId === user.id) return true;
    if (sub.assignedReviewerId && sub.assignedReviewerId === user.id) return true;
    return can({ id: user.id, role: user.role as UserRole }, 'submission.review.any');
  }

  /** Reviewers who may comment: the assigned reviewer or staff who may review any submission. */
  public canReview(sub: Submission, user: { id: string; role: string }): boolean {
    if (sub.assignedReviewerId && sub.assignedReviewerId === user.id) return true;
    return can({ id: user.id, role: user.role as UserRole }, 'submission.review.any');
  }

  public listSubmissions(
    user: { id: string; role: string },
    filter?: { status?: SubmissionStatus; publicationType?: string; reviewerId?: string }
  ): Submission[] {
    const all = Array.from(this.submissions.values());

    return all.filter((sub) => {
      // Security A01: deny by default (QC): only submissions this user may view
      if (!this.canView(sub, user)) return false;

      if (filter?.status && sub.status !== filter.status) return false;
      if (filter?.publicationType && sub.publicationType !== filter.publicationType) return false;
      if (filter?.reviewerId && sub.assignedReviewerId !== filter.reviewerId) return false;

      return true;
    }).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  /**
   * Assigns a proofreader/editor to a submission and advances status to 'in_review'.
   */
  public async assignReviewer(
    submissionId: string,
    reviewer: { id: string; name: string },
    assignedBy: { id: string; name: string },
    dueDate?: string
  ): Promise<Submission> {
    const sub = this.submissions.get(submissionId);
    if (!sub) {
      throw new Error(`Submission '${submissionId}' not found`);
    }

    sub.assignedReviewerId = reviewer.id;
    sub.assignedReviewerName = reviewer.name;
    sub.dueDate = dueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(); // 7-day default
    sub.status = 'in_review';
    sub.updatedAt = new Date().toISOString();

    await logAuditEvent({
      userId: assignedBy.id,
      action: 'editorial_decision',
      resourceType: 'submission',
      resourceId: submissionId,
      details: {
        action: 'reviewer_assigned',
        reviewerId: reviewer.id,
        reviewerName: reviewer.name,
        dueDate: sub.dueDate,
      },
    });

    // Notify assigned proofreader
    await NotificationService.notify({
      userId: reviewer.id,
      userEmail: `${reviewer.id}@waims.org`,
      userName: reviewer.name,
      event: 'editorial.review_assigned',
      category: 'editorial',
      title: `Review Assignment: ${sub.title}`,
      message: `You have been assigned to review "${sub.title}". Due date: ${new Date(sub.dueDate).toLocaleDateString()}.`,
      actionUrl: `/admin/editorial/review/${submissionId}`,
    });

    return sub;
  }

  /**
   * Adds an inline review comment on the locked manuscript.
   */
  public async addComment(
    submissionId: string,
    req: AddReviewCommentRequest,
    reviewer: { id: string; name: string; role: string }
  ): Promise<ReviewComment> {
    const sub = this.submissions.get(submissionId);
    if (!sub || !this.canReview(sub, reviewer)) {
      throw new Error('Submission not found');
    }

    const commentId = crypto.randomUUID();
    const comment: ReviewComment = {
      id: commentId,
      submissionId,
      reviewerId: reviewer.id,
      reviewerName: reviewer.name,
      reviewerRole: reviewer.role,
      anchorSpan: req.anchorSpan,
      commentText: req.commentText,
      recommendation: req.recommendation,
      authorVisible: req.authorVisible !== false,
      resolved: false,
      createdAt: new Date().toISOString(),
    };

    this.comments.set(commentId, comment);

    const existingIds = this.submissionComments.get(submissionId) || [];
    existingIds.push(commentId);
    this.submissionComments.set(submissionId, existingIds);

    await logAuditEvent({
      userId: reviewer.id,
      action: 'editorial_decision',
      resourceType: 'submission_comment',
      resourceId: commentId,
      details: {
        action: 'comment_added',
        submissionId,
        recommendation: req.recommendation,
        authorVisible: comment.authorVisible,
      },
    });

    return comment;
  }

  /**
   * Lists comments for a submission with author visibility filtering.
   */
  public listComments(
    submissionId: string,
    user: { id: string; role: string }
  ): ReviewComment[] {
    const sub = this.submissions.get(submissionId);
    if (!sub || !this.canView(sub, user)) return [];
    const commentIds = this.submissionComments.get(submissionId) || [];
    const all = commentIds.map((id) => this.comments.get(id)!).filter(Boolean);

    if (sub.authorId === user.id && !this.canReview(sub, user)) {
      // Authors only see comments marked as authorVisible
      return all.filter((c) => c.authorVisible);
    }
    return all;
  }

  /**
   * Author responds to a reviewer's comment.
   */
  public async respondToComment(
    commentId: string,
    authorResponse: string,
    author: { id: string }
  ): Promise<ReviewComment> {
    const comment = this.comments.get(commentId);
    // QC: only the author of the submission may respond to its comments
    const parentSub = comment ? this.submissions.get(comment.submissionId) : undefined;
    if (!comment || !parentSub || parentSub.authorId !== author.id) {
      throw new Error('Comment not found');
    }

    comment.authorResponse = authorResponse;

    await logAuditEvent({
      userId: author.id,
      action: 'editorial_decision',
      resourceType: 'submission_comment',
      resourceId: commentId,
      details: {
        action: 'author_responded',
      },
    });

    return comment;
  }

  /**
   * Author submits a revised manuscript (e.g. after revisions requested).
   * Increments the locked version and re-executes automated checks.
   */
  public async resubmit(
    submissionId: string,
    author: { id: string; name: string },
    newContentText: string,
    newContentJson?: Record<string, unknown> | string,
    authorNotes?: string
  ): Promise<Submission> {
    const sub = this.submissions.get(submissionId);
    if (!sub || sub.authorId !== author.id) {
      throw new Error('Submission not found');
    }

    const nextVersion = sub.lockedVersion + 1;
    const automatedChecks = AutomatedChecksEngine.runChecks(
      newContentText,
      sub.publicationType
    );

    sub.lockedVersion = nextVersion;
    sub.lockedContentText = newContentText;
    if (newContentJson) sub.lockedContentJson = newContentJson;
    sub.automatedChecks = automatedChecks;
    sub.status = sub.assignedReviewerId ? 'in_review' : 'submitted';
    sub.updatedAt = new Date().toISOString();

    await logAuditEvent({
      userId: author.id,
      action: 'editorial_decision',
      resourceType: 'submission',
      resourceId: submissionId,
      details: {
        action: 'manuscript_resubmitted',
        newVersion: nextVersion,
        wordCount: automatedChecks.wordCount,
        authorNotes,
      },
    });

    // Notify assigned reviewer if present
    if (sub.assignedReviewerId) {
      await NotificationService.notify({
        userId: sub.assignedReviewerId,
        userEmail: `${sub.assignedReviewerId}@waims.org`,
        userName: sub.assignedReviewerName || 'Reviewer',
        event: 'editorial.status_changed',
        category: 'editorial',
        title: `Manuscript Resubmitted: ${sub.title}`,
        message: `Author ${author.name} has submitted revised Version ${nextVersion} addressing review notes.`,
        actionUrl: `/admin/editorial/review/${submissionId}`,
      });
    }

    return sub;
  }

  /**
   * Records a formal editorial decision (accept, request changes, reject).
   */
  public async makeDecision(
    submissionId: string,
    editor: { id: string; name: string; role: string },
    decision: 'accepted' | 'revisions_requested' | 'rejected',
    rationale: string
  ): Promise<{ submission: Submission; decisionRecord: EditorialDecision }> {
    const sub = this.submissions.get(submissionId);
    if (!sub) {
      throw new Error(`Submission '${submissionId}' not found`);
    }

    const decisionRecord: EditorialDecision = {
      id: crypto.randomUUID(),
      submissionId,
      editorId: editor.id,
      editorName: editor.name,
      decision,
      rationale,
      decidedAt: new Date().toISOString(),
    };

    this.decisions.set(submissionId, decisionRecord);
    sub.status = decision;
    sub.updatedAt = new Date().toISOString();

    await logAuditEvent({
      userId: editor.id,
      action: 'editorial_decision',
      resourceType: 'submission',
      resourceId: submissionId,
      details: {
        action: 'decision_recorded',
        decision,
        rationale,
      },
    });

    // Notify author of editorial outcome
    const statusTitles: Record<string, string> = {
      accepted: 'Manuscript Accepted for Publication',
      revisions_requested: 'Revisions Requested on Manuscript',
      rejected: 'Editorial Decision: Manuscript Not Accepted',
    };

    await NotificationService.notify({
      userId: sub.authorId,
      userEmail: `${sub.authorId}@waims.org`,
      userName: sub.authorName,
      event: 'editorial.status_changed',
      category: 'editorial',
      title: statusTitles[decision] || 'Editorial Decision Recorded',
      message: `Editorial Decision: ${decision.replace('_', ' ').toUpperCase()}.\nRationale: ${rationale}`,
      actionUrl: `/admin/submissions/${submissionId}`,
    });

    return { submission: sub, decisionRecord };
  }

  /**
   * Retrieves decision record for a submission.
   */
  public getDecision(submissionId: string): EditorialDecision | undefined {
    return this.decisions.get(submissionId);
  }

  public clear(): void {
    this.submissions.clear();
    this.comments.clear();
    this.submissionComments.clear();
    this.decisions.clear();
  }
}

// One instance per server process (Next.js dev bundles routes separately; in-memory until Postgres).
const g = globalThis as unknown as { __defaultEditorialStore?: EditorialWorkflowStore };
export const defaultEditorialStore: EditorialWorkflowStore = (g.__defaultEditorialStore ??= new EditorialWorkflowStore());
