import { z } from 'zod';

export const TeamChapterStatusSchema = z.enum([
  'not_started',
  'writing',
  'submitted',
  'changes_requested',
  'approved'
]);
export type TeamChapterStatus = z.infer<typeof TeamChapterStatusSchema>;

export const TeamBookStatusSchema = z.enum([
  'planning',
  'in_progress',
  'ready_for_submission',
  'submitted',
  'published'
]);
export type TeamBookStatus = z.infer<typeof TeamBookStatusSchema>;

export interface ChapterAssignmentHistoryEntry {
  fromAssigneeId: string | null;
  toAssigneeId: string | null;
  assignedBy: string;
  reason?: string;
  changedAt: string;
}

export interface TeamChapterProject {
  id: string;
  projectId: string;
  teamBookId: string;
  institutionId: string;
  chapterNumber: number;
  title: string;
  targetPages: number;
  actualPages: number;
  wordCount: number;
  status: TeamChapterStatus;
  assigneeId: string | null;
  assigneeEmail: string | null;
  deadline: string | null;
  contentSummary: string | null;
  reviewNotes: string | null;
  assignmentHistory: ChapterAssignmentHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface TeamBookRecord {
  id: string;
  institutionId: string;
  title: string;
  subtitle?: string;
  theme: string;
  templateId: string;
  totalPlannedPages: number;
  chapterCount: number;
  deadline: string | null;
  status: TeamBookStatus;
  createdBy: string;
  chapters: TeamChapterProject[];
  createdAt: string;
  updatedAt: string;
}

export interface TeamBookProgress {
  teamBookId: string;
  institutionId: string;
  status: TeamBookStatus;
  totalChapters: number;
  statusCounts: Record<TeamChapterStatus, number>;
  approvedChapters: number;
  submittedChapters: number;
  totalPlannedPages: number;
  totalActualPages: number;
  percentComplete: number;
  overdueChapters: number;
  readyForSubmission: boolean;
}

export const CreateTeamBookChapterSeedSchema = z.object({
  title: z.string().trim().min(2).max(200),
  targetPages: z.number().int().min(1).max(200).default(20),
  deadline: z.string().datetime().optional(),
  assigneeId: z.string().trim().min(1).optional()
});

export const CreateTeamBookRequestSchema = z.object({
  institutionId: z.string().trim().min(1),
  title: z.string().trim().min(3).max(200),
  subtitle: z.string().trim().max(240).optional(),
  theme: z.string().trim().min(2).max(120),
  templateId: z.string().trim().min(1).max(80).default('academic-royal'),
  totalPlannedPages: z.number().int().min(10).max(2000).default(200),
  chapterCount: z.number().int().min(1).max(100).default(5),
  deadline: z.string().datetime().optional(),
  chapters: z.array(CreateTeamBookChapterSeedSchema).optional()
});
export type CreateTeamBookRequest = z.input<typeof CreateTeamBookRequestSchema>;

export const AssignTeamChapterRequestSchema = z.object({
  action: z.literal('assign'),
  assigneeId: z.string().trim().min(1),
  deadline: z.string().datetime().nullable().optional(),
  reason: z.string().trim().max(400).optional()
});

export const UpdateTeamChapterWorkRequestSchema = z.object({
  action: z.literal('update_work'),
  title: z.string().trim().min(2).max(200).optional(),
  status: z.enum(['writing', 'submitted']).optional(),
  actualPages: z.number().int().min(0).max(500).optional(),
  wordCount: z.number().int().min(0).max(200_000).optional(),
  contentSummary: z.string().trim().max(4000).optional()
});

export const ReviewTeamChapterRequestSchema = z.object({
  action: z.literal('review'),
  decision: z.enum(['approved', 'changes_requested']),
  reviewNotes: z.string().trim().max(2000).optional()
});

export const PatchTeamChapterRequestSchema = z.discriminatedUnion('action', [
  AssignTeamChapterRequestSchema,
  UpdateTeamChapterWorkRequestSchema,
  ReviewTeamChapterRequestSchema
]);
export type PatchTeamChapterRequest = z.input<typeof PatchTeamChapterRequestSchema>;
