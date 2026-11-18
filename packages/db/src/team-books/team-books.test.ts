import { describe, it, expect, beforeEach } from 'vitest';
import { TeamBookEngine, type TeamBookActor } from './team-book-engine';
import { InstitutionEngine } from '../institutions/index';
import { InMemoryAuditStore } from '../audit';
import { EmailChannelAdapter } from '../notifications/email';
import { defaultNotificationStore } from '../notifications/store';

const INST_ADMIN: TeamBookActor = { id: 'inst-admin-1', role: 'institution_admin', email: 'dean@uni.edu' };
const SCHOLAR_A: TeamBookActor = { id: 'scholar-a', role: 'institution_member', email: 'a@uni.edu' };
const SCHOLAR_B: TeamBookActor = { id: 'scholar-b', role: 'institution_member', email: 'b@uni.edu' };
const OUTSIDER: TeamBookActor = { id: 'outsider-1', role: 'institution_member', email: 'x@other.edu' };

describe('P4-T03 Team Book: Chapters as Projects', () => {
  let instEngine: InstitutionEngine;
  let auditStore: InMemoryAuditStore;
  let engine: TeamBookEngine;
  let institutionId: string;

  beforeEach(() => {
    instEngine = new InstitutionEngine();
    auditStore = new InMemoryAuditStore();
    engine = new TeamBookEngine(instEngine, auditStore);
    EmailChannelAdapter.reset();
    defaultNotificationStore.reset();

    const inst = instEngine.createInstitution({
      name: 'National Science University',
      domain: 'uni.edu',
      contactEmail: 'dean@uni.edu',
      billingOwnerId: INST_ADMIN.id
    });
    instEngine.verifyDomain(inst.id);
    institutionId = inst.id;

    instEngine.inviteFacultyMember({
      institutionId,
      userId: SCHOLAR_A.id,
      userEmail: 'a@uni.edu',
      userName: 'Scholar A',
      role: 'faculty_author'
    });
    instEngine.inviteFacultyMember({
      institutionId,
      userId: SCHOLAR_B.id,
      userEmail: 'b@uni.edu',
      userName: 'Scholar B',
      role: 'faculty_author'
    });
  });

  it('blocks unverified institutions from creating team books', async () => {
    const unverified = instEngine.createInstitution({
      name: 'Unverified College',
      domain: 'unverified.edu',
      contactEmail: 'admin@unverified.edu',
      billingOwnerId: 'unv-admin'
    });

    await expect(
      engine.createTeamBook(
        { id: 'unv-admin', role: 'institution_admin', email: 'admin@unverified.edu' },
        {
          institutionId: unverified.id,
          title: 'Draft Team Book',
          theme: 'Physics',
          chapterCount: 2
        }
      )
    ).rejects.toThrow(/verification is pending/i);
  });

  it('creates N chapter projects, isolates members to assigned chapters (A01), preserves reassignment history, and aggregates progress', async () => {
    const book = await engine.createTeamBook(INST_ADMIN, {
      institutionId,
      title: 'Advances in Applied Materials 2026',
      theme: 'Materials Science',
      totalPlannedPages: 120,
      chapters: [
        { title: 'Polymer Composites', targetPages: 40, assigneeId: SCHOLAR_A.id },
        { title: 'Ceramic Coatings', targetPages: 40, assigneeId: SCHOLAR_B.id },
        { title: 'Nano Catalysts', targetPages: 40 }
      ]
    });

    expect(book.chapters).toHaveLength(3);
    expect(book.chapters.every((c) => Boolean(c.projectId))).toBe(true);

    // OWASP A01: Scholar A sees ONLY Chapter 1; Outsider gets 403
    const scholarAView = engine.getTeamBook(SCHOLAR_A, book.id);
    expect(scholarAView.chapters).toHaveLength(1);
    expect(scholarAView.chapters[0].title).toBe('Polymer Composites');
    expect(() => engine.getTeamBook(OUTSIDER, book.id)).toThrow(/access/i);

    // Scholar A cannot edit Scholar B's chapter
    await expect(
      engine.patchChapter(SCHOLAR_A, book.id, book.chapters[1].id, {
        action: 'update_work',
        status: 'writing'
      })
    ).rejects.toThrow(/assigned chapter author/i);

    // Reassignment keeps full history and blocks cross-institution assignees
    await expect(
      engine.patchChapter(INST_ADMIN, book.id, book.chapters[2].id, {
        action: 'assign',
        assigneeId: OUTSIDER.id
      })
    ).rejects.toThrow(/not an active member/i);

    await engine.patchChapter(INST_ADMIN, book.id, book.chapters[2].id, {
      action: 'assign',
      assigneeId: SCHOLAR_A.id,
      reason: 'Initial assignment'
    });
    const reassigned = await engine.patchChapter(INST_ADMIN, book.id, book.chapters[2].id, {
      action: 'assign',
      assigneeId: SCHOLAR_B.id,
      reason: 'Workload rebalance'
    });
    expect(reassigned.chapter.assignmentHistory).toHaveLength(2);
    expect(reassigned.chapter.assignmentHistory[1].fromAssigneeId).toBe(SCHOLAR_A.id);
    expect(reassigned.chapter.assignmentHistory[1].toAssigneeId).toBe(SCHOLAR_B.id);

    // Scholar A writes & submits Chapter 1 -> Admin requests changes -> Scholar A resubmits -> Admin approves
    await engine.patchChapter(SCHOLAR_A, book.id, book.chapters[0].id, {
      action: 'update_work',
      status: 'writing',
      actualPages: 38,
      wordCount: 9500
    });
    await engine.patchChapter(SCHOLAR_A, book.id, book.chapters[0].id, {
      action: 'update_work',
      status: 'submitted'
    });
    await engine.patchChapter(INST_ADMIN, book.id, book.chapters[0].id, {
      action: 'review',
      decision: 'changes_requested',
      reviewNotes: 'Add section 3 citations'
    });
    await engine.patchChapter(SCHOLAR_A, book.id, book.chapters[0].id, {
      action: 'update_work',
      status: 'submitted',
      actualPages: 41
    });
    await engine.patchChapter(INST_ADMIN, book.id, book.chapters[0].id, {
      action: 'review',
      decision: 'approved'
    });

    // Scholar B submits & gets Chapters 2 and 3 approved
    for (const ch of [book.chapters[1], book.chapters[2]]) {
      await engine.patchChapter(SCHOLAR_B, book.id, ch.id, {
        action: 'update_work',
        status: 'submitted',
        actualPages: 40
      });
      await engine.patchChapter(INST_ADMIN, book.id, ch.id, {
        action: 'review',
        decision: 'approved'
      });
    }

    const progress = engine.getProgress(INST_ADMIN, book.id);
    expect(progress.approvedChapters).toBe(3);
    expect(progress.totalActualPages).toBe(121);
    expect(progress.percentComplete).toBe(100);
    expect(progress.readyForSubmission).toBe(true);
    expect(progress.status).toBe('ready_for_submission');

    expect(auditStore.query({ action: 'team_book_created' })).toHaveLength(1);
    expect(auditStore.query({ action: 'team_chapter_assigned' })).toHaveLength(2);
    expect(EmailChannelAdapter.getSentEmails().length).toBeGreaterThanOrEqual(5);
  });
});
