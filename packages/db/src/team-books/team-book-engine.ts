import { randomUUID } from 'node:crypto';
import {
  AppError,
  CreateTeamBookRequestSchema,
  PatchTeamChapterRequestSchema,
  type CreateTeamBookRequest,
  type PatchTeamChapterRequest,
  type TeamBookProgress,
  type TeamBookRecord,
  type TeamBookStatus,
  type TeamChapterProject,
  type TeamChapterStatus,
  type UserRole
} from '@waims/types';
import { defaultAuditStore, type InMemoryAuditStore } from '../audit';
import { defaultInstitutionEngine, type InstitutionEngine } from '../institutions/index';
import { NotificationService } from '../notifications/service';

export interface TeamBookActor {
  id: string;
  role: UserRole;
  email?: string;
  name?: string;
}

export interface TeamBookMutationMeta {
  ipAddress?: string;
  nowMs?: number;
}

const CHAPTER_WEIGHTS: Record<TeamChapterStatus, number> = {
  not_started: 0,
  writing: 0.35,
  changes_requested: 0.5,
  submitted: 0.8,
  approved: 1
};

function isPlatformAdmin(role: UserRole): boolean {
  return role === 'admin' || role === 'super_admin';
}

function cloneChapter(ch: TeamChapterProject): TeamChapterProject {
  return {
    ...ch,
    assignmentHistory: ch.assignmentHistory.map((h) => ({ ...h }))
  };
}

function cloneBook(book: TeamBookRecord, chaptersOverride?: TeamChapterProject[]): TeamBookRecord {
  const sourceChapters = chaptersOverride ?? book.chapters;
  return {
    ...book,
    chapters: sourceChapters.map(cloneChapter)
  };
}

/**
 * Team Book Engine: manages institution team books where each chapter is an isolated project (P4-T03).
 * Starts completely empty (no fabricated books or chapters).
 */
export class TeamBookEngine {
  private books: Map<string, TeamBookRecord> = new Map();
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
    this.books.clear();
  }

  private isInstitutionAdmin(actor: TeamBookActor, institutionId: string): boolean {
    if (isPlatformAdmin(actor.role)) return true;
    const inst = this.institutionEngine.getInstitution(institutionId);
    if (!inst) return false;
    if (inst.billingOwnerId === actor.id) return true;
    const members = this.institutionEngine.getFacultyMembers(institutionId);
    return members.some(
      (m) => m.userId === actor.id && m.status === 'active' && m.role === 'admin'
    );
  }

  private isInstitutionReviewer(actor: TeamBookActor, institutionId: string): boolean {
    if (this.isInstitutionAdmin(actor, institutionId)) return true;
    const members = this.institutionEngine.getFacultyMembers(institutionId);
    return members.some(
      (m) => m.userId === actor.id && m.status === 'active' && m.role === 'department_head'
    );
  }

  private findActiveInstitutionMember(institutionId: string, userId: string) {
    const members = this.institutionEngine.getFacultyMembers(institutionId);
    return members.find((m) => m.userId === userId && m.status === 'active');
  }

  private getBookOrThrow(teamBookId: string): TeamBookRecord {
    const book = this.books.get(teamBookId);
    if (!book) {
      throw new AppError(`Team book '${teamBookId}' not found.`, 404, 'TEAM_BOOK_NOT_FOUND');
    }
    return book;
  }

  private recomputeBookStatus(book: TeamBookRecord): TeamBookStatus {
    if (book.status === 'submitted' || book.status === 'published') return book.status;
    if (book.chapters.length > 0 && book.chapters.every((c) => c.status === 'approved')) {
      book.status = 'ready_for_submission';
    } else if (book.chapters.some((c) => c.status !== 'not_started' || c.assigneeId !== null)) {
      book.status = 'in_progress';
    } else {
      book.status = 'planning';
    }
    return book.status;
  }

  public async createTeamBook(
    actor: TeamBookActor,
    rawInput: CreateTeamBookRequest,
    meta?: TeamBookMutationMeta
  ): Promise<TeamBookRecord> {
    const parsed = CreateTeamBookRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }

    const input = parsed.data;
    if (!this.isInstitutionAdmin(actor, input.institutionId)) {
      throw new AppError(
        'Only institution administrators can create team books.',
        403,
        'FORBIDDEN'
      );
    }

    const quotaCheck = this.institutionEngine.canCreateFacultyProject(input.institutionId);
    if (!quotaCheck.allowed) {
      throw new AppError(
        quotaCheck.reason || 'Institution cannot create new team books.',
        403,
        'INSTITUTION_NOT_ELIGIBLE'
      );
    }

    const nowIso = new Date(meta?.nowMs ?? Date.now()).toISOString();
    const bookId = randomUUID();
    const count = input.chapters?.length ?? input.chapterCount;
    const defaultTargetPages = Math.max(1, Math.floor(input.totalPlannedPages / count));

    const chapters: TeamChapterProject[] = [];
    for (let idx = 0; idx < count; idx++) {
      const seed = input.chapters?.[idx];
      let assigneeId: string | null = null;
      let assigneeEmail: string | null = null;
      const history = [];

      if (seed?.assigneeId) {
        const member = this.findActiveInstitutionMember(input.institutionId, seed.assigneeId);
        if (!member) {
          throw new AppError(
            `Assignee '${seed.assigneeId}' is not an active member of this institution.`,
            400,
            'INVALID_ASSIGNEE'
          );
        }
        assigneeId = seed.assigneeId;
        assigneeEmail = member.userEmail;
        history.push({
          fromAssigneeId: null,
          toAssigneeId: assigneeId,
          assignedBy: actor.id,
          reason: 'Initial book creation assignment',
          changedAt: nowIso
        });
      }

      chapters.push({
        id: randomUUID(),
        projectId: randomUUID(),
        teamBookId: bookId,
        institutionId: input.institutionId,
        chapterNumber: idx + 1,
        title: seed?.title ?? `Chapter ${idx + 1}`,
        targetPages: seed?.targetPages ?? defaultTargetPages,
        actualPages: 0,
        wordCount: 0,
        status: 'not_started',
        assigneeId,
        assigneeEmail,
        deadline: seed?.deadline ?? input.deadline ?? null,
        contentSummary: null,
        reviewNotes: null,
        assignmentHistory: history,
        createdAt: nowIso,
        updatedAt: nowIso
      });
    }

    this.institutionEngine.recordFacultyProjectCreation(input.institutionId);

    const book: TeamBookRecord = {
      id: bookId,
      institutionId: input.institutionId,
      title: input.title,
      subtitle: input.subtitle,
      theme: input.theme,
      templateId: input.templateId,
      totalPlannedPages: input.totalPlannedPages,
      chapterCount: chapters.length,
      deadline: input.deadline ?? null,
      status: chapters.some((c) => c.assigneeId) ? 'in_progress' : 'planning',
      createdBy: actor.id,
      chapters,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    this.books.set(book.id, book);

    this.auditStore.append({
      actorId: actor.id,
      action: 'team_book_created',
      entityType: 'team_book',
      entityId: book.id,
      metadata: {
        institutionId: book.institutionId,
        title: book.title,
        chapterCount: book.chapterCount,
        totalPlannedPages: book.totalPlannedPages
      },
      ipAddress: meta?.ipAddress
    });

    return cloneBook(book);
  }

  public getTeamBook(actor: TeamBookActor, teamBookId: string): TeamBookRecord {
    const book = this.getBookOrThrow(teamBookId);
    if (this.isInstitutionReviewer(actor, book.institutionId)) {
      return cloneBook(book);
    }

    // OWASP A01: regular institution members see ONLY their assigned chapters
    const assigned = book.chapters.filter((ch) => ch.assigneeId === actor.id);
    if (assigned.length === 0) {
      throw new AppError(
        'You do not have access to this team book or any of its chapters.',
        403,
        'FORBIDDEN'
      );
    }
    return cloneBook(book, assigned);
  }

  public listTeamBooks(actor: TeamBookActor, institutionId?: string): TeamBookRecord[] {
    const results: TeamBookRecord[] = [];
    for (const book of this.books.values()) {
      if (institutionId && book.institutionId !== institutionId) continue;
      if (this.isInstitutionReviewer(actor, book.institutionId)) {
        results.push(cloneBook(book));
      } else {
        const assigned = book.chapters.filter((ch) => ch.assigneeId === actor.id);
        if (assigned.length > 0) {
          results.push(cloneBook(book, assigned));
        }
      }
    }
    return results.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  }

  public getProgress(actor: TeamBookActor, teamBookId: string, nowMs = Date.now()): TeamBookProgress {
    const book = this.getBookOrThrow(teamBookId);
    if (!this.isInstitutionReviewer(actor, book.institutionId)) {
      throw new AppError(
        'Only institution administrators or reviewers can view book-wide progress.',
        403,
        'FORBIDDEN'
      );
    }

    const statusCounts: Record<TeamChapterStatus, number> = {
      not_started: 0,
      writing: 0,
      submitted: 0,
      changes_requested: 0,
      approved: 0
    };

    let weightedSum = 0;
    let totalActualPages = 0;
    let overdueChapters = 0;

    for (const ch of book.chapters) {
      statusCounts[ch.status] += 1;
      weightedSum += CHAPTER_WEIGHTS[ch.status];
      totalActualPages += ch.actualPages;
      if (
        ch.deadline &&
        ch.status !== 'approved' &&
        Date.parse(ch.deadline) < nowMs
      ) {
        overdueChapters += 1;
      }
    }

    const totalChapters = book.chapters.length;
    const percentComplete =
      totalChapters === 0 ? 0 : Math.round((weightedSum / totalChapters) * 100);

    return {
      teamBookId: book.id,
      institutionId: book.institutionId,
      status: book.status,
      totalChapters,
      statusCounts,
      approvedChapters: statusCounts.approved,
      submittedChapters: statusCounts.submitted,
      totalPlannedPages: book.totalPlannedPages,
      totalActualPages,
      percentComplete,
      overdueChapters,
      readyForSubmission: totalChapters > 0 && statusCounts.approved === totalChapters
    };
  }

  public async patchChapter(
    actor: TeamBookActor,
    teamBookId: string,
    chapterId: string,
    rawInput: PatchTeamChapterRequest,
    meta?: TeamBookMutationMeta
  ): Promise<{ book: TeamBookRecord; chapter: TeamChapterProject }> {
    const book = this.getBookOrThrow(teamBookId);
    const chapter = book.chapters.find((c) => c.id === chapterId);
    if (!chapter) {
      throw new AppError(`Chapter '${chapterId}' not found in team book.`, 404, 'CHAPTER_NOT_FOUND');
    }

    const parsed = PatchTeamChapterRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }

    const input = parsed.data;
    const nowIso = new Date(meta?.nowMs ?? Date.now()).toISOString();

    if (input.action === 'assign') {
      if (!this.isInstitutionAdmin(actor, book.institutionId)) {
        throw new AppError('Only institution admins can assign or reassign chapters.', 403, 'FORBIDDEN');
      }

      const member = this.findActiveInstitutionMember(book.institutionId, input.assigneeId);
      if (!member) {
        throw new AppError(
          `Assignee '${input.assigneeId}' is not an active member of institution '${book.institutionId}'.`,
          403,
          'CROSS_INSTITUTION_ASSIGNMENT'
        );
      }

      const prevAssignee = chapter.assigneeId;
      chapter.assigneeId = input.assigneeId;
      chapter.assigneeEmail = member.userEmail;
      if (input.deadline !== undefined) {
        chapter.deadline = input.deadline;
      }
      chapter.assignmentHistory.push({
        fromAssigneeId: prevAssignee,
        toAssigneeId: input.assigneeId,
        assignedBy: actor.id,
        reason: input.reason,
        changedAt: nowIso
      });
      chapter.updatedAt = nowIso;
      book.updatedAt = nowIso;
      this.recomputeBookStatus(book);

      this.auditStore.append({
        actorId: actor.id,
        action: 'team_chapter_assigned',
        entityType: 'team_chapter',
        entityId: chapter.id,
        metadata: {
          teamBookId: book.id,
          chapterNumber: chapter.chapterNumber,
          fromAssigneeId: prevAssignee,
          toAssigneeId: input.assigneeId,
          reason: input.reason
        },
        ipAddress: meta?.ipAddress
      });

      await NotificationService.notify({
        userId: input.assigneeId,
        userEmail: member.userEmail,
        userName: member.userName,
        event: 'editorial.review_assigned',
        category: 'editorial',
        title: `Chapter assigned: ${chapter.title}`,
        message: `You have been assigned Chapter ${chapter.chapterNumber} ("${chapter.title}") in team book "${book.title}".${chapter.deadline ? ` Deadline: ${chapter.deadline}.` : ''}`,
        actionUrl: `/author/projects/${chapter.projectId}`,
        actionLabel: 'Open chapter editor',
        channels: ['email', 'in_app']
      });
    } else if (input.action === 'update_work') {
      const isAssignee = chapter.assigneeId === actor.id;
      const isAdmin = this.isInstitutionAdmin(actor, book.institutionId);
      if (!isAssignee && !isAdmin) {
        throw new AppError(
          'Only the assigned chapter author or institution admin can update this chapter.',
          403,
          'FORBIDDEN'
        );
      }

      if (chapter.status === 'approved') {
        throw new AppError(
          'Approved chapters cannot be modified directly; request changes first.',
          409,
          'CHAPTER_ALREADY_APPROVED'
        );
      }

      if (input.title !== undefined) chapter.title = input.title;
      if (input.actualPages !== undefined) chapter.actualPages = input.actualPages;
      if (input.wordCount !== undefined) chapter.wordCount = input.wordCount;
      if (input.contentSummary !== undefined) chapter.contentSummary = input.contentSummary;

      if (input.status && input.status !== chapter.status) {
        const validFrom: Record<'writing' | 'submitted', TeamChapterStatus[]> = {
          writing: ['not_started', 'changes_requested'],
          submitted: ['not_started', 'writing', 'changes_requested']
        };
        if (!validFrom[input.status].includes(chapter.status)) {
          throw new AppError(
            `Cannot transition chapter from '${chapter.status}' to '${input.status}'.`,
            409,
            'INVALID_CHAPTER_TRANSITION'
          );
        }

        const prevStatus = chapter.status;
        chapter.status = input.status;
        this.auditStore.append({
          actorId: actor.id,
          action: 'team_chapter_status_changed',
          entityType: 'team_chapter',
          entityId: chapter.id,
          metadata: { teamBookId: book.id, from: prevStatus, to: input.status },
          ipAddress: meta?.ipAddress
        });
      }

      chapter.updatedAt = nowIso;
      book.updatedAt = nowIso;
      this.recomputeBookStatus(book);
    } else if (input.action === 'review') {
      if (!this.isInstitutionReviewer(actor, book.institutionId)) {
        throw new AppError(
          'Only institution admins or reviewers can approve or request changes on chapters.',
          403,
          'FORBIDDEN'
        );
      }

      if (chapter.status !== 'submitted') {
        throw new AppError(
          `Chapter must be in 'submitted' state before review (current: '${chapter.status}').`,
          409,
          'CHAPTER_NOT_SUBMITTED'
        );
      }

      const prevStatus = chapter.status;
      chapter.status = input.decision;
      chapter.reviewNotes = input.reviewNotes ?? null;
      chapter.updatedAt = nowIso;
      book.updatedAt = nowIso;
      this.recomputeBookStatus(book);

      this.auditStore.append({
        actorId: actor.id,
        action: 'team_chapter_status_changed',
        entityType: 'team_chapter',
        entityId: chapter.id,
        metadata: {
          teamBookId: book.id,
          from: prevStatus,
          to: input.decision,
          reviewNotes: input.reviewNotes
        },
        ipAddress: meta?.ipAddress
      });

      if (chapter.assigneeId && chapter.assigneeEmail) {
        await NotificationService.notify({
          userId: chapter.assigneeId,
          userEmail: chapter.assigneeEmail,
          userName: chapter.assigneeEmail,
          event: 'editorial.status_changed',
          category: 'editorial',
          title:
            input.decision === 'approved'
              ? `Chapter approved: ${chapter.title}`
              : `Changes requested: ${chapter.title}`,
          message:
            input.decision === 'approved'
              ? `Chapter ${chapter.chapterNumber} ("${chapter.title}") in "${book.title}" has been approved.`
              : `Changes were requested on Chapter ${chapter.chapterNumber} ("${chapter.title}").${input.reviewNotes ? ` Notes: ${input.reviewNotes}` : ''}`,
          actionUrl: `/author/projects/${chapter.projectId}`,
          actionLabel: 'View chapter',
          channels: ['email', 'in_app']
        });
      }
    }

    const visibleBook = this.getTeamBook(actor, book.id);
    return { book: visibleBook, chapter: cloneChapter(chapter) };
  }
}

export const defaultTeamBookEngine = new TeamBookEngine();
