import { describe, it, expect, beforeEach } from 'vitest';
import {
  defaultEditorialStore,
  AutomatedChecksEngine,
} from './index';
import { defaultAuditStore } from '../index';
import { defaultNotificationStore } from '../notifications';

describe('P2-T13: Submission & editorial review workflow', () => {
  const authorUser = { id: 'author-88', name: 'Dr. Ramesh Sharma', role: 'author' };
  const proofreader1 = { id: 'proofreader-10', name: 'Ananya Roy', role: 'proofreader' };
  const proofreader2 = { id: 'proofreader-20', name: 'Karan Patel', role: 'proofreader' };
  const editorUser = { id: 'editor-lead-1', name: 'Chief Editor Sen', role: 'admin' };

  beforeEach(() => {
    defaultEditorialStore.clear();
    defaultAuditStore.count();
    defaultNotificationStore.reset();
  });

  describe('P2-T13-S1: Submit + Version Lock', () => {
    it('locks manuscript at Version 1 and records submission metadata', async () => {
      const submission = await defaultEditorialStore.createSubmission(
        {
          publicationId: 'book-ch-101',
          publicationType: 'chapter',
          title: 'Quantum Transport in Carbon Nanotubes',
          contentText: 'This chapter provides an exhaustive review of ballistic electron transport in single-walled carbon nanotubes across low temperatures.',
        },
        authorUser
      );

      expect(submission.id).toBeDefined();
      expect(submission.status).toBe('submitted');
      expect(submission.lockedVersion).toBe(1);
      expect(submission.lockedContentText).toContain('ballistic electron transport');
      expect(submission.authorId).toBe(authorUser.id);
      expect(submission.submittedAt).toBeDefined();

      // Verify audit event
      const audits = defaultAuditStore.query({ action: 'editorial_decision', entityId: submission.id });
      expect(audits.length).toBeGreaterThan(0);
      expect(audits[0].actorId).toBe(authorUser.id);
    });
  });

  describe('P2-T13-S2: Automated Checks Job', () => {
    it('evaluates grammar, similarity, AI assistance %, and publishing length standards', () => {
      const longManuscript = (
        'The investigation explores renewable energy microgrid efficiency in agricultural zones. ' +
        'Empirical trials establish a substantial reduction in transmission losses under localized storage. '
      ).repeat(40); // ~400 words

      const checks = AutomatedChecksEngine.runChecks(longManuscript, 'chapter');

      expect(checks.wordCount).toBeGreaterThan(300);
      expect(checks.similarityPercent).toBeGreaterThanOrEqual(0);
      expect(checks.aiAssistancePercent).toBeGreaterThanOrEqual(0);
      expect(checks.status).toBeDefined();
      expect(['within_standard', 'under_length', 'over_length']).toContain(checks.wordCountStatus);
    });
  });

  describe('P2-T13-S3: Review Queue + Assignment & A01 Security', () => {
    it('enforces A01 access control: proofreaders only see assigned submissions', async () => {
      const sub1 = await defaultEditorialStore.createSubmission(
        { publicationId: 'ch-1', title: 'Chapter 1', contentText: 'Content of chapter 1', publicationType: 'chapter' },
        authorUser
      );
      const sub2 = await defaultEditorialStore.createSubmission(
        { publicationId: 'ch-2', title: 'Chapter 2', contentText: 'Content of chapter 2', publicationType: 'chapter' },
        authorUser
      );

      // Assign sub1 to proofreader1, sub2 to proofreader2
      await defaultEditorialStore.assignReviewer(sub1.id, proofreader1, editorUser);
      await defaultEditorialStore.assignReviewer(sub2.id, proofreader2, editorUser);

      // Proofreader 1 lists queue -> must ONLY see sub1
      const p1List = defaultEditorialStore.listSubmissions(proofreader1);
      expect(p1List.length).toBe(1);
      expect(p1List[0].id).toBe(sub1.id);

      // Proofreader 2 lists queue -> must ONLY see sub2
      const p2List = defaultEditorialStore.listSubmissions(proofreader2);
      expect(p2List.length).toBe(1);
      expect(p2List[0].id).toBe(sub2.id);

      // Admin lists queue -> sees both
      const adminList = defaultEditorialStore.listSubmissions(editorUser);
      expect(adminList.length).toBe(2);
    });

    it('advances status to in_review and notifies proofreader upon assignment', async () => {
      const sub = await defaultEditorialStore.createSubmission(
        { publicationId: 'ch-assign', title: 'Solar Thermal Physics', contentText: 'Sample physics chapter', publicationType: 'chapter' },
        authorUser
      );

      const assigned = await defaultEditorialStore.assignReviewer(
        sub.id,
        proofreader1,
        editorUser,
        '2026-12-01T00:00:00.000Z'
      );

      expect(assigned.status).toBe('in_review');
      expect(assigned.assignedReviewerId).toBe(proofreader1.id);
      expect(assigned.assignedReviewerName).toBe(proofreader1.name);

      // Verify email notification dispatched to proofreader
      const notifications = defaultNotificationStore.getNotifications(proofreader1.id);
      expect(notifications.length).toBeGreaterThan(0);
      expect(notifications[0].title).toContain('Solar Thermal Physics');
    });
  });

  describe('P2-T13-S4: Inline Comments & Author Resubmission', () => {
    it('allows reviewer to attach anchored comments and allows author to respond', async () => {
      const sub = await defaultEditorialStore.createSubmission(
        { publicationId: 'ch-comment', title: 'Atmospheric Chemistry', contentText: 'Ozone depletion dynamics in the lower stratosphere.', publicationType: 'chapter' },
        authorUser
      );
      // Only the assigned reviewer (or review-any staff) may comment
      await defaultEditorialStore.assignReviewer(sub.id, proofreader1, editorUser);

      const comment = await defaultEditorialStore.addComment(
        sub.id,
        {
          commentText: 'Please clarify chlorine radical chain reaction mechanisms.',
          recommendation: 'minor_revision',
          anchorSpan: { from: 0, to: 15, selectedText: 'Ozone depletion' },
          authorVisible: true,
        },
        proofreader1
      );

      expect(comment.id).toBeDefined();
      expect(comment.recommendation).toBe('minor_revision');

      // Author responds to comment
      const updatedComment = await defaultEditorialStore.respondToComment(
        comment.id,
        'Clarified radical propagation steps in Equation 4.',
        authorUser
      );
      expect(updatedComment.authorResponse).toContain('Clarified radical propagation');

      // Verify comments listing
      const comments = defaultEditorialStore.listComments(sub.id, authorUser);
      expect(comments.length).toBe(1);
    });

    it('resubmits revised manuscript with incremented version and re-run automated checks', async () => {
      const sub = await defaultEditorialStore.createSubmission(
        { publicationId: 'ch-resubmit', title: 'Macroeconomics', contentText: 'Version 1 initial draft.', publicationType: 'chapter' },
        authorUser
      );
      await defaultEditorialStore.assignReviewer(sub.id, proofreader1, editorUser);

      // Resubmit v2
      const resubmitted = await defaultEditorialStore.resubmit(
        sub.id,
        authorUser,
        'Version 2 revised draft with expanded mathematical proofs and empirical tests.',
        undefined,
        'Addressed reviewer feedback on equations.'
      );

      expect(resubmitted.lockedVersion).toBe(2);
      expect(resubmitted.lockedContentText).toContain('expanded mathematical proofs');
      expect(resubmitted.status).toBe('in_review'); // still with assigned reviewer
    });
  });

  describe('P2-T13-S5: Decisions & Notifications', () => {
    it('executes formal editorial approval and dispatches acceptance notification', async () => {
      const sub = await defaultEditorialStore.createSubmission(
        { publicationId: 'ch-accept', title: 'Machine Learning in Genomics', contentText: 'Comprehensive survey of transformers in DNA sequence modeling.', publicationType: 'chapter' },
        authorUser
      );

      const { submission, decisionRecord } = await defaultEditorialStore.makeDecision(
        sub.id,
        editorUser,
        'accepted',
        'Manuscript demonstrates exceptional academic rigor and complies fully with publication rubrics.'
      );

      expect(submission.status).toBe('accepted');
      expect(decisionRecord.decision).toBe('accepted');
      expect(decisionRecord.editorId).toBe(editorUser.id);

      // Verify notification to author
      const authorNotes = defaultNotificationStore.getNotifications(authorUser.id);
      expect(authorNotes.some((n) => n.title.includes('Accepted') || n.message.includes('ACCEPTED'))).toBe(true);
    });

    it('executes revisions_requested decision with formal rationale', async () => {
      const sub = await defaultEditorialStore.createSubmission(
        { publicationId: 'ch-revisions', title: 'Urban Sociology', contentText: 'A sociological inquiry.', publicationType: 'chapter' },
        authorUser
      );

      const { submission } = await defaultEditorialStore.makeDecision(
        sub.id,
        editorUser,
        'revisions_requested',
        'Please expand literature review on post-industrial migration trends.'
      );

      expect(submission.status).toBe('revisions_requested');
    });
  });

  describe('P2-T13-S6: End-to-End Workflow & Audit Integrity', () => {
    it('completes the full end-to-end editorial lifecycle with full audit trail', async () => {
      // 1. Author submits
      const sub = await defaultEditorialStore.createSubmission(
        { publicationId: 'e2e-pub', title: 'E2E Publishing Lifecycle', contentText: 'Initial manuscript content.', publicationType: 'chapter' },
        authorUser
      );
      expect(sub.status).toBe('submitted');

      // 2. Editor assigns
      await defaultEditorialStore.assignReviewer(sub.id, proofreader1, editorUser);

      // 3. Reviewer comments
      await defaultEditorialStore.addComment(
        sub.id,
        { commentText: 'Please cite 2025 benchmark', recommendation: 'minor_revision', authorVisible: true },
        proofreader1
      );

      // 4. Author resubmits
      await defaultEditorialStore.resubmit(sub.id, authorUser, 'Revised content with 2025 benchmark cited.');

      // 5. Editor approves
      await defaultEditorialStore.makeDecision(sub.id, editorUser, 'accepted', 'Approved for production compilation.');

      // 6. Verify audit logs recorded every stage of the lifecycle
      const audits = defaultAuditStore.query({ action: 'editorial_decision' });
      expect(audits.length).toBeGreaterThanOrEqual(5);
    });
  });
});

describe('P2-T13 QC: deny-by-default access', () => {
  it('readers and other authors cannot list, view or comment on a submission', async () => {
    const { defaultEditorialStore: store } = await import('./store');
    const owner = { id: 'qc-owner', name: 'Owner', role: 'author' };
    const sub = await store.createSubmission(
      { publicationId: 'qc-pub', title: 'QC Title', contentText: 'Body text for the QC access test.', publicationType: 'chapter' } as never,
      owner
    );
    const reader = { id: 'qc-reader', role: 'reader' };
    const otherAuthor = { id: 'qc-other', role: 'author' };
    const admin = { id: 'qc-admin', role: 'admin' };
    expect(store.canView(sub, owner)).toBe(true);
    expect(store.canView(sub, reader)).toBe(false);
    expect(store.canView(sub, otherAuthor)).toBe(false);
    expect(store.canView(sub, admin)).toBe(true);
    expect(store.listSubmissions(reader).some((s) => s.id === sub.id)).toBe(false);
    expect(store.listComments(sub.id, reader)).toEqual([]);
    await expect(store.addComment(sub.id, { body: 'x' } as never, { id: 'qc-reader', name: 'R', role: 'reader' })).rejects.toThrow();
    await expect(store.resubmit(sub.id, { id: 'qc-other', name: 'O' }, 'new text')).rejects.toThrow();
  });
});
