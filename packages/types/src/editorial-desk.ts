import { z } from 'zod';

export const EditorialWorkTypeSchema = z.enum([
  'article',
  'research_paper',
  'white_paper',
  'chapter',
  'book',
  'team_book',
  'institutional_book',
]);
export type EditorialWorkType = z.infer<typeof EditorialWorkTypeSchema>;

export const EditorialStageSchema = z.enum(['junior_review', 'senior_review']);
export type EditorialStage = z.infer<typeof EditorialStageSchema>;

export const EditorialBoardColumnSchema = z.enum([
  'new',
  'junior_review',
  'senior_review',
  'changes_requested',
  'approved',
  'rejected',
]);
export type EditorialBoardColumn = z.infer<typeof EditorialBoardColumnSchema>;

export const RoutingRuleSchema = z.object({
  workType: EditorialWorkTypeSchema,
  stages: z.array(EditorialStageSchema).min(1).max(2),
  weightPoints: z.number().int().min(1).max(50),
  slaWorkingDaysByStage: z.object({
    junior_review: z.number().int().min(1).max(60),
    senior_review: z.number().int().min(1).max(60),
  }),
});
export type RoutingRule = z.infer<typeof RoutingRuleSchema>;

export const CreateReviewTicketSchema = z.object({
  submissionId: z.string().min(1),
  publicationId: z.string().min(1),
  title: z.string().trim().min(2).max(240),
  workType: EditorialWorkTypeSchema,
  language: z.string().trim().min(2).max(16).default('en'),
  stream: z.string().trim().max(80).nullable().optional(),
  authorInstitutionId: z.string().trim().min(1).nullable().optional(),
  clientId: z.string().trim().min(1).nullable().optional(),
});
export type CreateReviewTicketInput = z.input<typeof CreateReviewTicketSchema>;

export const ReassignTicketSchema = z.object({
  toEditorId: z.string().min(1),
  reason: z.string().trim().min(3).max(500),
  blockAutoMove: z.boolean().optional(),
});
export type ReassignTicketInput = z.infer<typeof ReassignTicketSchema>;

export const TicketDecisionSchema = z.object({
  decision: z.enum(['approve', 'request_changes', 'reject']),
  note: z.string().trim().max(2000).optional(),
});
export type TicketDecisionInput = z.infer<typeof TicketDecisionSchema>;

export type ReviewTicketHistoryAction =
  | 'created'
  | 'auto_assigned'
  | 'reassigned'
  | 'stage_advanced'
  | 'changes_requested'
  | 'approved'
  | 'rejected'
  | 'sla_warning'
  | 'sla_overdue'
  | 'sla_auto_moved'
  | 'admin_override';

export interface ReviewTicketHistoryEntry {
  id: string;
  timestamp: string;
  action: ReviewTicketHistoryAction;
  actorId: string;
  fromEditorId?: string | null;
  toEditorId?: string | null;
  stage?: EditorialStage | null;
  reason?: string | null;
}

export interface ReviewTicketRecord {
  id: string;
  ticketNumber: string;
  submissionId: string;
  publicationId: string;
  title: string;
  workType: EditorialWorkType;
  language: string;
  stream: string | null;
  authorId: string;
  authorName: string;
  authorInstitutionId: string | null;
  clientId: string | null;
  weightPoints: number;
  column: EditorialBoardColumn;
  stages: EditorialStage[];
  currentStageIndex: number;
  currentStage: EditorialStage | null;
  assignedEditorId: string | null;
  assignedEditorName: string | null;
  dueAt: string | null;
  stageStartedAt: string | null;
  slaWarningSentAt: string | null;
  slaOverdueAt: string | null;
  slaAutoMoveBlockedByAdmin: boolean;
  history: ReviewTicketHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface EditorWorkloadSummary {
  userId: string;
  displayName: string;
  tier: 'junior' | 'senior';
  status: 'available' | 'busy' | 'on_leave';
  openTicketsCount: number;
  overdueCount: number;
  currentLoadPoints: number;
  weeklyCapacityPoints: number;
  utilizationPct: number;
}
