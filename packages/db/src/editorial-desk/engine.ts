import crypto from 'node:crypto';
import {
  CreateReviewTicketSchema,
  ReassignTicketSchema,
  RoutingRuleSchema,
  TicketDecisionSchema,
  isEditorCurrentlyAvailable,
  normalizeEditorTier,
  type CreateReviewTicketInput,
  type EditorialBoardColumn,
  type EditorialStage,
  type EditorialWorkType,
  type EditorProfileRecord,
  type EditorTier,
  type EditorWorkloadSummary,
  type ReassignTicketInput,
  type ReviewTicketHistoryEntry,
  type ReviewTicketRecord,
  type RoutingRule,
  type TicketDecisionInput,
} from '@waims/types';
import { logAuditEvent } from '../audit';
import { defaultEditorProfileStore, type EditorProfileStore } from '../editor-profiles/store';
import { NotificationService } from '../notifications';

export class EditorialDeskError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'EditorialDeskError';
    this.code = code;
    this.status = status;
  }
}

export function addWorkingDays(start: Date, workingDays: number): Date {
  const result = new Date(start.getTime());
  let remaining = Math.max(0, Math.floor(workingDays));
  while (remaining > 0) {
    result.setUTCDate(result.getUTCDate() + 1);
    const day = result.getUTCDay();
    if (day !== 0 && day !== 6) {
      remaining -= 1;
    }
  }
  return result;
}

export function workingDaysElapsed(from: Date, to: Date): number {
  if (to.getTime() <= from.getTime()) return 0;
  const msPerDay = 86_400_000;
  let fullDays = 0;
  const cursor = new Date(from.getTime());
  while (cursor.getTime() + msPerDay <= to.getTime()) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const dow = cursor.getUTCDay();
    if (dow !== 0 && dow !== 6) {
      fullDays += 1;
    }
  }
  return fullDays;
}

/**
 * Counts elapsed milliseconds excluding weekends (Sat/Sun) so an 80% SLA reminder
 * on a 5-working-day window fires on working day 4 (Friday) rather than Sunday.
 */
function workingMsBetween(fromMs: number, toMs: number): number {
  if (toMs <= fromMs) return 0;
  const hourMs = 3_600_000;
  let total = 0;
  let cursor = fromMs;
  while (cursor < toMs) {
    const next = Math.min(toMs, cursor + hourMs);
    const dow = new Date(cursor).getUTCDay();
    if (dow !== 0 && dow !== 6) {
      total += next - cursor;
    }
    cursor = next;
  }
  return total;
}

function defaultRoutingRules(): Map<EditorialWorkType, RoutingRule> {
  const rules: RoutingRule[] = [
    {
      workType: 'article',
      stages: ['junior_review'],
      weightPoints: 2,
      slaWorkingDaysByStage: { junior_review: 5, senior_review: 5 },
    },
    {
      workType: 'research_paper',
      stages: ['junior_review'],
      weightPoints: 3,
      slaWorkingDaysByStage: { junior_review: 5, senior_review: 5 },
    },
    {
      workType: 'white_paper',
      stages: ['junior_review'],
      weightPoints: 3,
      slaWorkingDaysByStage: { junior_review: 5, senior_review: 5 },
    },
    {
      workType: 'chapter',
      stages: ['junior_review'],
      weightPoints: 2,
      slaWorkingDaysByStage: { junior_review: 5, senior_review: 5 },
    },
    {
      workType: 'book',
      stages: ['junior_review', 'senior_review'],
      weightPoints: 6,
      slaWorkingDaysByStage: { junior_review: 10, senior_review: 5 },
    },
    {
      workType: 'team_book',
      stages: ['junior_review', 'senior_review'],
      weightPoints: 8,
      slaWorkingDaysByStage: { junior_review: 10, senior_review: 5 },
    },
    {
      workType: 'institutional_book',
      stages: ['junior_review', 'senior_review'],
      weightPoints: 8,
      slaWorkingDaysByStage: { junior_review: 10, senior_review: 5 },
    },
  ];
  return new Map(rules.map((r) => [r.workType, r]));
}

function requiredTierForStage(stage: EditorialStage): EditorTier {
  return stage === 'senior_review' ? 'senior' : 'junior';
}

export interface BoardFilter {
  editorId?: string;
  workType?: EditorialWorkType;
  clientId?: string;
  overdueOnly?: boolean;
  search?: string;
  now?: Date;
}

export interface SlaSweepSummary {
  checked: number;
  warningsSent: string[];
  overdueAlerted: string[];
  autoMoved: Array<{ ticketId: string; ticketNumber: string; fromEditorId: string; toEditorId: string }>;
}

export class EditorialDeskEngine {
  private readonly tickets = new Map<string, ReviewTicketRecord>();
  private readonly routingRules: Map<EditorialWorkType, RoutingRule>;
  private readonly editorStore: EditorProfileStore;
  private ticketSequence = 0;

  constructor(editorStore: EditorProfileStore = defaultEditorProfileStore) {
    this.editorStore = editorStore;
    this.routingRules = defaultRoutingRules();
  }

  public listRoutingRules(): RoutingRule[] {
    return Array.from(this.routingRules.values());
  }

  public async upsertRoutingRule(rule: RoutingRule, actorId: string): Promise<RoutingRule> {
    const parsed = RoutingRuleSchema.parse(rule);
    this.routingRules.set(parsed.workType, parsed);
    await logAuditEvent({
      userId: actorId,
      action: 'editorial_routing_rule_updated',
      resourceType: 'editorial_routing_rule',
      resourceId: parsed.workType,
      details: {
        stages: parsed.stages,
        weightPoints: parsed.weightPoints,
        slaWorkingDaysByStage: parsed.slaWorkingDaysByStage,
      },
    });
    return parsed;
  }

  private hasConflictOfInterest(
    editor: EditorProfileRecord,
    context: { authorId: string; authorInstitutionId: string | null }
  ): boolean {
    if (editor.userId === context.authorId) return true;
    if (
      context.authorInstitutionId &&
      editor.institutionId &&
      editor.institutionId === context.authorInstitutionId
    ) {
      return true;
    }
    return false;
  }

  private isEligibleForStage(
    editor: EditorProfileRecord,
    params: {
      requiredTier: EditorTier;
      language: string;
      stream: string | null;
      weightPoints: number;
      authorId: string;
      authorInstitutionId: string | null;
      excludeEditorIds?: Set<string>;
      now: Date;
      allowSeniorForJunior?: boolean;
    }
  ): boolean {
    if (params.excludeEditorIds?.has(editor.userId)) return false;
    if (params.requiredTier === 'senior' && editor.tier !== 'senior') return false;
    if (params.requiredTier === 'junior' && editor.tier !== 'junior' && !params.allowSeniorForJunior) {
      return false;
    }
    if (!isEditorCurrentlyAvailable(editor, params.now)) return false;
    if (editor.currentLoadPoints + params.weightPoints > editor.weeklyCapacityPoints) return false;
    if (this.hasConflictOfInterest(editor, params)) return false;

    const lang = params.language.trim().toLowerCase();
    if (!editor.languages.some((l) => l.toLowerCase() === lang)) return false;

    if (params.stream && editor.streams.length > 0) {
      const targetStream = params.stream.trim().toLowerCase();
      if (!editor.streams.some((s) => s.toLowerCase() === targetStream)) return false;
    }
    return true;
  }

  public pickBestEditor(params: {
    stage: EditorialStage;
    language: string;
    stream: string | null;
    weightPoints: number;
    authorId: string;
    authorInstitutionId: string | null;
    clientId: string | null;
    excludeEditorIds?: Set<string>;
    now?: Date;
  }): EditorProfileRecord | null {
    const now = params.now ?? new Date();
    const requiredTier = requiredTierForStage(params.stage);

    // 1. Enterprise / Institution dedicated POC editor first (primary -> backup)
    const dedicatedKey = params.clientId ?? params.authorInstitutionId;
    if (dedicatedKey) {
      const dedicated = this.editorStore.getDedicatedClient(dedicatedKey);
      if (dedicated) {
        const candidates = [dedicated.primaryEditorId, dedicated.backupEditorId].filter(
          (id): id is string => Boolean(id)
        );
        for (const candidateId of candidates) {
          const prof = this.editorStore.getEditor(candidateId);
          if (
            prof &&
            this.isEligibleForStage(prof, {
              ...params,
              requiredTier,
              now,
              allowSeniorForJunior: true,
            })
          ) {
            return prof;
          }
        }
      }
    }

    // 2. General eligible pool for the stage tier: least weighted load -> round-robin (oldest lastAssignedAt)
    const eligible = this.editorStore.listEditors().filter((editor) =>
      this.isEligibleForStage(editor, { ...params, requiredTier, now, allowSeniorForJunior: false })
    );
    if (eligible.length === 0) return null;

    eligible.sort((a, b) => {
      if (a.currentLoadPoints !== b.currentLoadPoints) {
        return a.currentLoadPoints - b.currentLoadPoints;
      }
      const aTime = a.lastAssignedAt ? Date.parse(a.lastAssignedAt) : 0;
      const bTime = b.lastAssignedAt ? Date.parse(b.lastAssignedAt) : 0;
      if (aTime !== bTime) return aTime - bTime;
      return a.userId.localeCompare(b.userId);
    });

    return eligible[0];
  }

  public async createTicket(
    input: CreateReviewTicketInput,
    author: { id: string; name: string },
    now: Date = new Date()
  ): Promise<ReviewTicketRecord> {
    const parsed = CreateReviewTicketSchema.parse(input);
    const rule = this.routingRules.get(parsed.workType)!;
    this.ticketSequence += 1;
    const year = now.getUTCFullYear();
    const ticketNumber = `ED-${year}-${String(this.ticketSequence).padStart(6, '0')}`;
    const firstStage = rule.stages[0];
    const nowIso = now.toISOString();

    const picked = this.pickBestEditor({
      stage: firstStage,
      language: parsed.language,
      stream: parsed.stream ?? null,
      weightPoints: rule.weightPoints,
      authorId: author.id,
      authorInstitutionId: parsed.authorInstitutionId ?? null,
      clientId: parsed.clientId ?? null,
      now,
    });

    const history: ReviewTicketHistoryEntry[] = [
      {
        id: crypto.randomUUID(),
        timestamp: nowIso,
        action: 'created',
        actorId: author.id,
        stage: firstStage,
      },
    ];

    let dueAt: string | null = null;
    let stageStartedAt: string | null = null;
    let column: EditorialBoardColumn = 'new';

    if (picked) {
      this.editorStore.adjustLoad(picked.userId, rule.weightPoints, nowIso);
      stageStartedAt = nowIso;
      dueAt = addWorkingDays(now, rule.slaWorkingDaysByStage[firstStage]).toISOString();
      column = firstStage;
      history.push({
        id: crypto.randomUUID(),
        timestamp: nowIso,
        action: 'auto_assigned',
        actorId: 'system',
        toEditorId: picked.userId,
        stage: firstStage,
      });
    }

    const record: ReviewTicketRecord = {
      id: crypto.randomUUID(),
      ticketNumber,
      submissionId: parsed.submissionId,
      publicationId: parsed.publicationId,
      title: parsed.title,
      workType: parsed.workType,
      language: parsed.language.toLowerCase(),
      stream: parsed.stream ?? null,
      authorId: author.id,
      authorName: author.name,
      authorInstitutionId: parsed.authorInstitutionId ?? null,
      clientId: parsed.clientId ?? null,
      weightPoints: rule.weightPoints,
      column,
      stages: [...rule.stages],
      currentStageIndex: 0,
      currentStage: firstStage,
      assignedEditorId: picked?.userId ?? null,
      assignedEditorName: picked?.displayName ?? null,
      dueAt,
      stageStartedAt,
      slaWarningSentAt: null,
      slaOverdueAt: null,
      slaAutoMoveBlockedByAdmin: false,
      history,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.tickets.set(record.id, record);

    await logAuditEvent({
      userId: author.id,
      action: 'editorial_ticket_created',
      resourceType: 'editorial_ticket',
      resourceId: record.id,
      details: {
        ticketNumber: record.ticketNumber,
        workType: record.workType,
        stage: firstStage,
        assignedEditorId: record.assignedEditorId,
      },
    });

    if (picked) {
      await NotificationService.notify({
        userId: picked.userId,
        userEmail: picked.email,
        userName: picked.displayName,
        event: 'editorial.status_changed',
        category: 'editorial',
        title: `New Editorial Ticket Assigned: ${record.ticketNumber}`,
        message: `"${record.title}" (${record.workType}) was auto-assigned to you for ${firstStage}.`,
        actionUrl: `/admin/review/${record.id}`,
      });
    }

    return record;
  }

  public canViewTicket(ticket: ReviewTicketRecord, actor: { id: string; role: string }): boolean {
    if (actor.role === 'admin' || actor.role === 'super_admin') return true;
    if (ticket.authorId === actor.id) return true;
    if (ticket.assignedEditorId && ticket.assignedEditorId === actor.id) return true;
    return false;
  }

  public getTicketForActor(
    ticketId: string,
    actor: { id: string; role: string }
  ): ReviewTicketRecord | null {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) return null;
    if (!this.canViewTicket(ticket, actor)) return null;
    return ticket;
  }

  public listTicketsForActor(actor: { id: string; role: string }): ReviewTicketRecord[] {
    return Array.from(this.tickets.values())
      .filter((t) => this.canViewTicket(t, actor))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  public getMyQueue(editorId: string): ReviewTicketRecord[] {
    return Array.from(this.tickets.values())
      .filter(
        (t) =>
          t.assignedEditorId === editorId &&
          (t.column === 'junior_review' || t.column === 'senior_review')
      )
      .sort((a, b) => {
        const ad = a.dueAt ? Date.parse(a.dueAt) : Number.MAX_SAFE_INTEGER;
        const bd = b.dueAt ? Date.parse(b.dueAt) : Number.MAX_SAFE_INTEGER;
        return ad - bd;
      });
  }

  public async reassignTicket(
    ticketId: string,
    input: ReassignTicketInput,
    adminActor: { id: string; role: string },
    now: Date = new Date()
  ): Promise<ReviewTicketRecord> {
    if (adminActor.role !== 'admin' && adminActor.role !== 'super_admin') {
      throw new EditorialDeskError('FORBIDDEN', 'Only admins may reassign tickets', 403);
    }

    const parsed = ReassignTicketSchema.parse(input);
    const ticket = this.tickets.get(ticketId);
    if (!ticket) {
      throw new EditorialDeskError('TICKET_NOT_FOUND', 'Editorial ticket not found', 404);
    }
    if (!ticket.currentStage) {
      throw new EditorialDeskError('TICKET_CLOSED', 'Cannot reassign a closed ticket', 409);
    }

    const targetEditor = this.editorStore.getEditor(parsed.toEditorId);
    if (!targetEditor) {
      throw new EditorialDeskError('EDITOR_NOT_FOUND', 'Target editor profile not found', 404);
    }
    if (this.hasConflictOfInterest(targetEditor, ticket)) {
      throw new EditorialDeskError(
        'CONFLICT_OF_INTEREST',
        'Target editor has a conflict of interest with the author or institution',
        409
      );
    }

    const prevEditorId = ticket.assignedEditorId;
    if (prevEditorId) {
      this.editorStore.adjustLoad(prevEditorId, -ticket.weightPoints);
    }

    const nowIso = now.toISOString();
    const rule = this.routingRules.get(ticket.workType)!;
    this.editorStore.adjustLoad(targetEditor.userId, ticket.weightPoints, nowIso);

    const updated: ReviewTicketRecord = {
      ...ticket,
      column: ticket.currentStage,
      assignedEditorId: targetEditor.userId,
      assignedEditorName: targetEditor.displayName,
      stageStartedAt: nowIso,
      dueAt: addWorkingDays(now, rule.slaWorkingDaysByStage[ticket.currentStage]).toISOString(),
      slaWarningSentAt: null,
      slaOverdueAt: null,
      slaAutoMoveBlockedByAdmin: parsed.blockAutoMove ?? ticket.slaAutoMoveBlockedByAdmin,
      history: [
        ...ticket.history,
        {
          id: crypto.randomUUID(),
          timestamp: nowIso,
          action: parsed.blockAutoMove ? 'admin_override' : 'reassigned',
          actorId: adminActor.id,
          fromEditorId: prevEditorId,
          toEditorId: targetEditor.userId,
          stage: ticket.currentStage,
          reason: parsed.reason,
        },
      ],
      updatedAt: nowIso,
    };

    this.tickets.set(ticketId, updated);

    await logAuditEvent({
      userId: adminActor.id,
      action: 'editorial_ticket_reassigned',
      resourceType: 'editorial_ticket',
      resourceId: ticketId,
      details: {
        ticketNumber: ticket.ticketNumber,
        fromEditorId: prevEditorId,
        toEditorId: targetEditor.userId,
        reason: parsed.reason,
        blockAutoMove: updated.slaAutoMoveBlockedByAdmin,
      },
    });

    await NotificationService.notify({
      userId: targetEditor.userId,
      userEmail: targetEditor.email,
      userName: targetEditor.displayName,
      event: 'editorial.status_changed',
      category: 'editorial',
      title: `Ticket Reassigned to You: ${ticket.ticketNumber}`,
      message: `"${ticket.title}" was reassigned to you. Reason: ${parsed.reason}`,
      actionUrl: `/admin/review/${ticket.id}`,
    });

    return updated;
  }

  public async moveTicketColumn(
    ticketId: string,
    targetColumn: EditorialBoardColumn,
    actor: { id: string; role: string }
  ): Promise<ReviewTicketRecord> {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) {
      throw new EditorialDeskError('TICKET_NOT_FOUND', 'Editorial ticket not found', 404);
    }
    const nowIso = new Date().toISOString();
    const updated: ReviewTicketRecord = {
      ...ticket,
      column: targetColumn,
      currentStage:
        targetColumn === 'junior_review'
          ? 'junior_review'
          : targetColumn === 'senior_review'
          ? 'senior_review'
          : targetColumn === 'approved' || targetColumn === 'rejected'
          ? null
          : ticket.currentStage,
      updatedAt: nowIso,
      history: [
        ...ticket.history,
        {
          id: crypto.randomUUID(),
          timestamp: nowIso,
          action: 'admin_override',
          actorId: actor.id,
          stage: ticket.currentStage,
          reason: `Moved via drag and drop to ${targetColumn}`,
        },
      ],
    };
    this.tickets.set(ticketId, updated);
    return updated;
  }

  public async recordDecision(
    ticketId: string,
    input: TicketDecisionInput,
    actor: { id: string; role: string },
    now: Date = new Date()
  ): Promise<ReviewTicketRecord> {
    const parsed = TicketDecisionSchema.parse(input);
    const ticket = this.tickets.get(ticketId);
    if (!ticket) {
      throw new EditorialDeskError('TICKET_NOT_FOUND', 'Editorial ticket not found', 404);
    }

    const isAdmin = actor.role === 'admin' || actor.role === 'super_admin';
    if (!isAdmin && ticket.assignedEditorId !== actor.id) {
      throw new EditorialDeskError('TICKET_NOT_FOUND', 'Editorial ticket not found', 404);
    }
    if (!ticket.currentStage) {
      throw new EditorialDeskError('TICKET_CLOSED', 'Ticket is already closed', 409);
    }

    // Enforce tier check for non-admin editors
    if (!isAdmin) {
      const actorTier = normalizeEditorTier(actor.role);
      if (ticket.currentStage === 'senior_review' && actorTier !== 'senior') {
        throw new EditorialDeskError(
          'SENIOR_TIER_REQUIRED',
          'Senior editor tier is required for senior_review approval',
          403
        );
      }
    }

    const nowIso = now.toISOString();
    const prevEditorId = ticket.assignedEditorId;
    const turnaroundHours = ticket.stageStartedAt
      ? Math.max(0, (now.getTime() - Date.parse(ticket.stageStartedAt)) / 3_600_000)
      : 0;

    // Release current editor load
    if (prevEditorId) {
      this.editorStore.adjustLoad(prevEditorId, -ticket.weightPoints);
    }

    let nextTicket: ReviewTicketRecord;

    if (parsed.decision === 'approve') {
      if (prevEditorId) {
        this.editorStore.recordReviewOutcome(prevEditorId, 'approved', turnaroundHours);
      }

      const nextStageIdx = ticket.currentStageIndex + 1;
      if (nextStageIdx < ticket.stages.length) {
        // Advance to next stage (e.g. junior_review -> senior_review for books)
        const nextStage = ticket.stages[nextStageIdx];
        const rule = this.routingRules.get(ticket.workType)!;
        const exclude = new Set<string>(prevEditorId ? [prevEditorId] : []);
        const nextEditor = this.pickBestEditor({
          stage: nextStage,
          language: ticket.language,
          stream: ticket.stream,
          weightPoints: ticket.weightPoints,
          authorId: ticket.authorId,
          authorInstitutionId: ticket.authorInstitutionId,
          clientId: ticket.clientId,
          excludeEditorIds: exclude,
          now,
        });

        const nextHistory: ReviewTicketHistoryEntry[] = [
          ...ticket.history,
          {
            id: crypto.randomUUID(),
            timestamp: nowIso,
            action: 'stage_advanced',
            actorId: actor.id,
            fromEditorId: prevEditorId,
            toEditorId: nextEditor?.userId ?? null,
            stage: nextStage,
            reason: parsed.note ?? null,
          },
        ];

        if (nextEditor) {
          this.editorStore.adjustLoad(nextEditor.userId, ticket.weightPoints, nowIso);
          nextHistory.push({
            id: crypto.randomUUID(),
            timestamp: nowIso,
            action: 'auto_assigned',
            actorId: 'system',
            toEditorId: nextEditor.userId,
            stage: nextStage,
          });
        }

        nextTicket = {
          ...ticket,
          column: nextEditor ? nextStage : 'new',
          currentStageIndex: nextStageIdx,
          currentStage: nextStage,
          assignedEditorId: nextEditor?.userId ?? null,
          assignedEditorName: nextEditor?.displayName ?? null,
          stageStartedAt: nextEditor ? nowIso : null,
          dueAt: nextEditor
            ? addWorkingDays(now, rule.slaWorkingDaysByStage[nextStage]).toISOString()
            : null,
          slaWarningSentAt: null,
          slaOverdueAt: null,
          slaAutoMoveBlockedByAdmin: false,
          history: nextHistory,
          updatedAt: nowIso,
        };

        if (nextEditor) {
          await NotificationService.notify({
            userId: nextEditor.userId,
            userEmail: nextEditor.email,
            userName: nextEditor.displayName,
            event: 'editorial.status_changed',
            category: 'editorial',
            title: `Senior Review Ready: ${ticket.ticketNumber}`,
            message: `"${ticket.title}" passed junior review and was auto-assigned to you.`,
            actionUrl: `/admin/review/${ticket.id}`,
          });
        }
      } else {
        // Final approval
        nextTicket = {
          ...ticket,
          column: 'approved',
          currentStage: null,
          assignedEditorId: null,
          assignedEditorName: null,
          dueAt: null,
          history: [
            ...ticket.history,
            {
              id: crypto.randomUUID(),
              timestamp: nowIso,
              action: 'approved',
              actorId: actor.id,
              stage: ticket.currentStage,
              reason: parsed.note ?? null,
            },
          ],
          updatedAt: nowIso,
        };
      }
    } else if (parsed.decision === 'request_changes') {
      if (prevEditorId) {
        this.editorStore.recordReviewOutcome(prevEditorId, 'changes_requested', turnaroundHours);
      }
      nextTicket = {
        ...ticket,
        column: 'changes_requested',
        assignedEditorId: prevEditorId,
        dueAt: null,
        history: [
          ...ticket.history,
          {
            id: crypto.randomUUID(),
            timestamp: nowIso,
            action: 'changes_requested',
            actorId: actor.id,
            stage: ticket.currentStage,
            reason: parsed.note ?? null,
          },
        ],
        updatedAt: nowIso,
      };
    } else {
      nextTicket = {
        ...ticket,
        column: 'rejected',
        currentStage: null,
        assignedEditorId: null,
        assignedEditorName: null,
        dueAt: null,
        history: [
          ...ticket.history,
          {
            id: crypto.randomUUID(),
            timestamp: nowIso,
            action: 'rejected',
            actorId: actor.id,
            stage: ticket.currentStage,
            reason: parsed.note ?? null,
          },
        ],
        updatedAt: nowIso,
      };
    }

    this.tickets.set(ticketId, nextTicket);

    await logAuditEvent({
      userId: actor.id,
      action: 'editorial_decision',
      resourceType: 'editorial_ticket',
      resourceId: ticketId,
      details: {
        ticketNumber: ticket.ticketNumber,
        decision: parsed.decision,
        resultingColumn: nextTicket.column,
      },
    });

    await NotificationService.notify({
      userId: ticket.authorId,
      userEmail: `${ticket.authorId}@waims.org`,
      userName: ticket.authorName,
      event: 'editorial.status_changed',
      category: 'editorial',
      title: `Editorial Update (${ticket.ticketNumber}): ${nextTicket.column}`,
      message: `Your submission "${ticket.title}" moved to ${nextTicket.column}.`,
      actionUrl: `/studio/submissions`,
    });

    return nextTicket;
  }

  /**
   * Owner decision (2026-11-20):
   * - 80% of SLA elapsed -> reminder to editor
   * - Overdue -> alert editor + admin
   * - 1 working day past due with no action -> auto-move to next available editor (unless admin override)
   */
  public async runSlaSweep(now: Date = new Date(), adminAlertUserId = 'waims-admin-desk'): Promise<SlaSweepSummary> {
    const summary: SlaSweepSummary = {
      checked: 0,
      warningsSent: [],
      overdueAlerted: [],
      autoMoved: [],
    };
    const nowMs = now.getTime();
    const nowIso = now.toISOString();

    for (const ticket of this.tickets.values()) {
      if (
        (ticket.column !== 'junior_review' && ticket.column !== 'senior_review') ||
        !ticket.currentStage ||
        !ticket.assignedEditorId ||
        !ticket.dueAt ||
        !ticket.stageStartedAt
      ) {
        continue;
      }

      summary.checked += 1;
      const startMs = Date.parse(ticket.stageStartedAt);
      const dueMs = Date.parse(ticket.dueAt);
      const totalWorkingMs = Math.max(1, workingMsBetween(startMs, dueMs));
      const elapsedWorkingMs = workingMsBetween(startMs, Math.min(nowMs, dueMs));
      const elapsedFraction = elapsedWorkingMs / totalWorkingMs;

      // 1. 80% reminder
      if (elapsedFraction >= 0.8 && nowMs <= dueMs && !ticket.slaWarningSentAt) {
        ticket.slaWarningSentAt = nowIso;
        ticket.updatedAt = nowIso;
        ticket.history.push({
          id: crypto.randomUUID(),
          timestamp: nowIso,
          action: 'sla_warning',
          actorId: 'system',
          toEditorId: ticket.assignedEditorId,
          stage: ticket.currentStage,
          reason: '80% of stage SLA window elapsed',
        });
        summary.warningsSent.push(ticket.id);

        const ed = this.editorStore.getEditor(ticket.assignedEditorId);
        if (ed) {
          await NotificationService.notify({
            userId: ed.userId,
            userEmail: ed.email,
            userName: ed.displayName,
            event: 'editorial.status_changed',
            category: 'editorial',
            title: `SLA Reminder (80%): ${ticket.ticketNumber}`,
            message: `"${ticket.title}" is due on ${ticket.dueAt}.`,
            actionUrl: `/admin/review/${ticket.id}`,
          });
        }
        continue;
      }

      // 2. Overdue handling
      if (nowMs > dueMs) {
        if (!ticket.slaOverdueAt) {
          ticket.slaOverdueAt = nowIso;
          ticket.updatedAt = nowIso;
          ticket.history.push({
            id: crypto.randomUUID(),
            timestamp: nowIso,
            action: 'sla_overdue',
            actorId: 'system',
            toEditorId: ticket.assignedEditorId,
            stage: ticket.currentStage,
            reason: 'Stage SLA exceeded; alerted editor and admin',
          });
          summary.overdueAlerted.push(ticket.id);

          const ed = this.editorStore.getEditor(ticket.assignedEditorId);
          if (ed) {
            await NotificationService.notify({
              userId: ed.userId,
              userEmail: ed.email,
              userName: ed.displayName,
              event: 'editorial.status_changed',
              category: 'editorial',
              title: `Overdue Ticket Alert: ${ticket.ticketNumber}`,
              message: `"${ticket.title}" is overdue. It will auto-move after 1 working day without action.`,
              actionUrl: `/admin/review/${ticket.id}`,
            });
          }
          await NotificationService.notify({
            userId: adminAlertUserId,
            userEmail: 'editorial-admin@waims.org',
            userName: 'Editorial Admin',
            event: 'editorial.status_changed',
            category: 'editorial',
            title: `Admin SLA Overdue Alert: ${ticket.ticketNumber}`,
            message: `Assigned editor ${ticket.assignedEditorName ?? ticket.assignedEditorId} exceeded SLA.`,
            actionUrl: `/admin/review/${ticket.id}`,
          });
        }

        // 3. Auto-move after 1 working day past due (unless admin override)
        const overdueWorkingDays = workingDaysElapsed(new Date(dueMs), now);
        if (overdueWorkingDays >= 1 && !ticket.slaAutoMoveBlockedByAdmin) {
          const prevEditorId = ticket.assignedEditorId;
          const nextEditor = this.pickBestEditor({
            stage: ticket.currentStage,
            language: ticket.language,
            stream: ticket.stream,
            weightPoints: ticket.weightPoints,
            authorId: ticket.authorId,
            authorInstitutionId: ticket.authorInstitutionId,
            clientId: ticket.clientId,
            excludeEditorIds: new Set([prevEditorId]),
            now,
          });

          if (nextEditor) {
            const rule = this.routingRules.get(ticket.workType)!;
            this.editorStore.adjustLoad(prevEditorId, -ticket.weightPoints);
            this.editorStore.adjustLoad(nextEditor.userId, ticket.weightPoints, nowIso);

            ticket.assignedEditorId = nextEditor.userId;
            ticket.assignedEditorName = nextEditor.displayName;
            ticket.stageStartedAt = nowIso;
            ticket.dueAt = addWorkingDays(
              now,
              rule.slaWorkingDaysByStage[ticket.currentStage]
            ).toISOString();
            ticket.slaWarningSentAt = null;
            ticket.slaOverdueAt = null;
            ticket.updatedAt = nowIso;
            ticket.history.push({
              id: crypto.randomUUID(),
              timestamp: nowIso,
              action: 'sla_auto_moved',
              actorId: 'system',
              fromEditorId: prevEditorId,
              toEditorId: nextEditor.userId,
              stage: ticket.currentStage,
              reason: 'Overdue >= 1 working day without action; auto-moved to next available editor',
            });

            summary.autoMoved.push({
              ticketId: ticket.id,
              ticketNumber: ticket.ticketNumber,
              fromEditorId: prevEditorId,
              toEditorId: nextEditor.userId,
            });

            await logAuditEvent({
              userId: 'system',
              action: 'editorial_sla_auto_moved',
              resourceType: 'editorial_ticket',
              resourceId: ticket.id,
              details: {
                ticketNumber: ticket.ticketNumber,
                fromEditorId: prevEditorId,
                toEditorId: nextEditor.userId,
              },
            });

            await NotificationService.notify({
              userId: nextEditor.userId,
              userEmail: nextEditor.email,
              userName: nextEditor.displayName,
              event: 'editorial.status_changed',
              category: 'editorial',
              title: `SLA Auto-Assigned Ticket: ${ticket.ticketNumber}`,
              message: `"${ticket.title}" was auto-moved to you due to SLA escalation.`,
              actionUrl: `/admin/review/${ticket.id}`,
            });
          }
        }
      }
    }

    return summary;
  }

  public getBoard(filter: BoardFilter = {}): Record<EditorialBoardColumn, ReviewTicketRecord[]> {
    const nowMs = (filter.now ?? new Date()).getTime();
    const q = filter.search?.trim().toLowerCase() ?? '';

    const columns: Record<EditorialBoardColumn, ReviewTicketRecord[]> = {
      new: [],
      junior_review: [],
      senior_review: [],
      changes_requested: [],
      approved: [],
      rejected: [],
    };

    for (const ticket of this.tickets.values()) {
      if (filter.editorId && ticket.assignedEditorId !== filter.editorId) continue;
      if (filter.workType && ticket.workType !== filter.workType) continue;
      if (filter.clientId && ticket.clientId !== filter.clientId && ticket.authorInstitutionId !== filter.clientId) {
        continue;
      }
      if (filter.overdueOnly) {
        if (!ticket.dueAt || Date.parse(ticket.dueAt) >= nowMs) continue;
      }
      if (q) {
        const hay = `${ticket.ticketNumber} ${ticket.title} ${ticket.authorName}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      columns[ticket.column].push(ticket);
    }

    return columns;
  }

  public getWorkload(now: Date = new Date()): EditorWorkloadSummary[] {
    const nowMs = now.getTime();
    const openByEditor = new Map<string, { open: number; overdue: number }>();

    for (const t of this.tickets.values()) {
      if (!t.assignedEditorId) continue;
      if (t.column !== 'junior_review' && t.column !== 'senior_review') continue;
      const cur = openByEditor.get(t.assignedEditorId) ?? { open: 0, overdue: 0 };
      cur.open += 1;
      if (t.dueAt && Date.parse(t.dueAt) < nowMs) cur.overdue += 1;
      openByEditor.set(t.assignedEditorId, cur);
    }

    return this.editorStore.listEditors().map((e) => {
      const counts = openByEditor.get(e.userId) ?? { open: 0, overdue: 0 };
      return {
        userId: e.userId,
        displayName: e.displayName,
        tier: e.tier,
        status: e.status,
        openTicketsCount: counts.open,
        overdueCount: counts.overdue,
        currentLoadPoints: e.currentLoadPoints,
        weeklyCapacityPoints: e.weeklyCapacityPoints,
        utilizationPct: Math.min(
          100,
          Math.round((e.currentLoadPoints / Math.max(1, e.weeklyCapacityPoints)) * 100)
        ),
      };
    });
  }

  public clear(): void {
    this.tickets.clear();
    this.ticketSequence = 0;
    this.routingRules.clear();
    for (const [k, v] of defaultRoutingRules()) {
      this.routingRules.set(k, v);
    }
  }
}

const g_desk = globalThis as unknown as { __waimsEditorialDeskEngine?: EditorialDeskEngine };
export const defaultEditorialDeskEngine: EditorialDeskEngine =
  (g_desk.__waimsEditorialDeskEngine ??= new EditorialDeskEngine(defaultEditorProfileStore));
