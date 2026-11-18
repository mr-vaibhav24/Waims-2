import { z } from 'zod';

export const TeamBookSubmissionStatusSchema = z.enum([
  'submitted',
  'in_review',
  'revisions_requested',
  'accepted',
  'rejected'
]);
export type TeamBookSubmissionStatus = z.infer<typeof TeamBookSubmissionStatusSchema>;

export const SubmittedChapterSnapshotSchema = z.object({
  chapterId: z.string().trim().min(1),
  chapterNumber: z.number().int().positive(),
  title: z.string().trim().min(1).max(200),
  authorId: z.string().trim().min(1),
  authorEmail: z.string().trim().email().optional(),
  pageCount: z.number().int().min(1).max(500),
  institutionApproved: z.boolean(),
  qrateAssessmentId: z.string().trim().optional(),
  qrateBand: z.enum(['A+', 'A', 'B+', 'B', 'C', 'D']).optional(),
  qrateScore: z.number().min(0).max(100).optional()
});
export type SubmittedChapterSnapshot = z.infer<typeof SubmittedChapterSnapshotSchema>;

export interface TeamBookDecisionEntry {
  from: TeamBookSubmissionStatus;
  to: TeamBookSubmissionStatus;
  actorId: string;
  actorRole: string;
  notes?: string;
  chapterFeedback?: Array<{ chapterId: string; note: string }>;
  decidedAt: string;
}

export interface TeamBookSubmissionRecord {
  id: string;
  submissionNumber: string;
  teamBookId: string;
  institutionId: string;
  institutionName: string;
  bookTitle: string;
  theme: string;
  submittedBy: string;
  submittedByEmail: string;
  submissionVersion: number;
  status: TeamBookSubmissionStatus;
  proofreadingIncluded: true;
  totalChapters: number;
  totalPages: number;
  chapters: SubmittedChapterSnapshot[];
  notes?: string;
  decisionHistory: TeamBookDecisionEntry[];
  submittedAt: string;
  updatedAt: string;
}

export interface TeamBookReadinessResult {
  ready: boolean;
  totalChapters: number;
  approvedChapters: number;
  unapprovedChapterIds: string[];
  totalPages: number;
  reasons: string[];
}

export const SubmitTeamBookRequestSchema = z.object({
  teamBookId: z.string().trim().min(1),
  institutionId: z.string().trim().min(1),
  bookTitle: z.string().trim().min(3).max(200),
  theme: z.string().trim().min(2).max(120),
  chapters: z.array(SubmittedChapterSnapshotSchema).min(1).max(100),
  notes: z.string().trim().max(2000).optional()
});
export type SubmitTeamBookRequest = z.input<typeof SubmitTeamBookRequestSchema>;

export const RecordTeamBookDecisionRequestSchema = z.object({
  status: z.enum(['in_review', 'revisions_requested', 'accepted', 'rejected']),
  notes: z.string().trim().max(2000).optional(),
  chapterFeedback: z
    .array(
      z.object({
        chapterId: z.string().trim().min(1),
        note: z.string().trim().min(1).max(1000)
      })
    )
    .optional(),
  chapterQrateUpdates: z
    .array(
      z.object({
        chapterId: z.string().trim().min(1),
        qrateAssessmentId: z.string().trim().min(1),
        qrateBand: z.enum(['A+', 'A', 'B+', 'B', 'C', 'D']),
        qrateScore: z.number().min(0).max(100)
      })
    )
    .optional()
});
export type RecordTeamBookDecisionRequest = z.input<typeof RecordTeamBookDecisionRequestSchema>;
