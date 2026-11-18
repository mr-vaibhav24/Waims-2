import { describe, it, expect, beforeEach } from 'vitest';
import {
  TeamBookSubmissionEngine,
  evaluateTeamBookReadiness,
  type SubmissionActor
} from './submission-engine';
import { InstitutionEngine } from '../institutions/index';
import { InMemoryAuditStore } from '../audit';
import { EmailChannelAdapter } from '../notifications/email';
import { defaultNotificationStore } from '../notifications/store';

const INST_ADMIN: SubmissionActor = { id: 'dean-1', role: 'institution_admin', email: 'dean@uni.edu' };
const INST_MEMBER: SubmissionActor = { id: 'member-1', role: 'institution_member', email: 'm@uni.edu' };
const OTHER_ADMIN: SubmissionActor = { id: 'dean-2', role: 'institution_admin', email: 'dean@other.edu' };
const WAIMS_ADMIN: SubmissionActor = { id: 'waims-1', role: 'super_admin', email: 'super@waims.org' };

describe('P4-T05 Submit Team Book to WAIMS (Level 3)', () => {
  let instEngine: InstitutionEngine;
  let auditStore: InMemoryAuditStore;
  let engine: TeamBookSubmissionEngine;
  let institutionId: string;

  beforeEach(() => {
    instEngine = new InstitutionEngine();
    auditStore = new InMemoryAuditStore();
    engine = new TeamBookSubmissionEngine(instEngine, auditStore);
    EmailChannelAdapter.reset();
    defaultNotificationStore.reset();

    const inst = instEngine.createInstitution({
      name: 'Apex University',
      domain: 'uni.edu',
      contactEmail: 'dean@uni.edu',
      billingOwnerId: INST_ADMIN.id
    });
    instEngine.verifyDomain(inst.id);
    institutionId = inst.id;

    instEngine.inviteFacultyMember({
      institutionId,
      userId: INST_MEMBER.id,
      userEmail: INST_MEMBER.email,
      role: 'faculty_author'
    });
  });

  it('refuses submission when any chapter is unapproved or actor is not institution admin', async () => {
    const check = evaluateTeamBookReadiness([
      { chapterId: 'c1', chapterNumber: 1, title: 'Ch 1', authorId: 'a1', pageCount: 20, institutionApproved: true },
      { chapterId: 'c2', chapterNumber: 2, title: 'Ch 2', authorId: 'a2', pageCount: 25, institutionApproved: false }
    ]);
    expect(check.ready).toBe(false);
    expect(check.unapprovedChapterIds).toEqual(['c2']);

    await expect(
      engine.submitTeamBook(INST_ADMIN, {
        teamBookId: 'tb-1',
        institutionId,
        bookTitle: 'Climate Adaptation Studies',
        theme: 'Climate Science',
        chapters: [
          { chapterId: 'c1', chapterNumber: 1, title: 'Ch 1', authorId: 'a1', pageCount: 20, institutionApproved: true },
          { chapterId: 'c2', chapterNumber: 2, title: 'Ch 2', authorId: 'a2', pageCount: 25, institutionApproved: false }
        ]
      })
    ).rejects.toThrow(/not yet approved/i);

    await expect(
      engine.submitTeamBook(INST_MEMBER, {
        teamBookId: 'tb-1',
        institutionId,
        bookTitle: 'Climate Adaptation Studies',
        theme: 'Climate Science',
        chapters: [
          { chapterId: 'c1', chapterNumber: 1, title: 'Ch 1', authorId: 'a1', pageCount: 20, institutionApproved: true }
        ]
      })
    ).rejects.toThrow(/institution administrators/i);
  });

  it('submits approved book, enforces A01 visibility, flows WAIMS decisions & Qrate updates back, and supports v2 resubmission', async () => {
    const sub = await engine.submitTeamBook(INST_ADMIN, {
      teamBookId: 'tb-100',
      institutionId,
      bookTitle: 'Renewable Grid Engineering',
      theme: 'Energy',
      chapters: [
        { chapterId: 'c1', chapterNumber: 1, title: 'Solar Microgrids', authorId: 'a1', pageCount: 30, institutionApproved: true },
        { chapterId: 'c2', chapterNumber: 2, title: 'Battery Storage', authorId: 'a2', pageCount: 35, institutionApproved: true }
      ]
    });

    expect(sub.proofreadingIncluded).toBe(true);
    expect(sub.status).toBe('submitted');
    expect(sub.totalPages).toBe(65);
    expect(sub.submissionVersion).toBe(1);

    // Other institution cannot view
    expect(() => engine.getSubmission(OTHER_ADMIN, sub.id)).toThrow(/access/i);
    // Institution admin cannot self-approve WAIMS review
    await expect(
      engine.recordWaimsDecision(INST_ADMIN, sub.id, { status: 'accepted' })
    ).rejects.toThrow(/WAIMS editorial reviewers/i);

    // WAIMS requests revisions with per-chapter Qrate updates
    const rev = await engine.recordWaimsDecision(WAIMS_ADMIN, sub.id, {
      status: 'revisions_requested',
      notes: 'Clarify Table 2 units in Chapter 2',
      chapterFeedback: [{ chapterId: 'c2', note: 'Verify kWh units' }],
      chapterQrateUpdates: [
        { chapterId: 'c1', qrateAssessmentId: 'qr-1', qrateBand: 'A', qrateScore: 86 }
      ]
    });
    expect(rev.status).toBe('revisions_requested');
    expect(rev.chapters[0].qrateBand).toBe('A');

    // Institution resubmits v2 -> WAIMS accepts
    const v2 = await engine.submitTeamBook(INST_ADMIN, {
      teamBookId: 'tb-100',
      institutionId,
      bookTitle: 'Renewable Grid Engineering',
      theme: 'Energy',
      chapters: [
        { chapterId: 'c1', chapterNumber: 1, title: 'Solar Microgrids', authorId: 'a1', pageCount: 30, institutionApproved: true },
        { chapterId: 'c2', chapterNumber: 2, title: 'Battery Storage', authorId: 'a2', pageCount: 36, institutionApproved: true }
      ],
      notes: 'Table 2 units corrected'
    });
    expect(v2.submissionVersion).toBe(2);
    expect(v2.status).toBe('submitted');

    const accepted = await engine.recordWaimsDecision(WAIMS_ADMIN, sub.id, {
      status: 'accepted',
      notes: 'Cleared for publication'
    });
    expect(accepted.status).toBe('accepted');
    expect(EmailChannelAdapter.getSentEmails()).toHaveLength(4);
    expect(auditStore.query({ entityId: sub.id })).toHaveLength(4);
  });
});
