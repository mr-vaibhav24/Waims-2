import { z } from 'zod';

export const SubmissionStatusSchema = z.enum([
  'draft',
  'submitted',
  'in_review',
  'revisions_requested',
  'accepted',
  'rejected',
]);

export type SubmissionStatus = z.infer<typeof SubmissionStatusSchema>;

export const AutomatedChecksResultSchema = z.object({
  status: z.enum(['pending', 'passed', 'warnings', 'failed']),
  grammarIssuesCount: z.number().int().nonnegative(),
  similarityPercent: z.number().min(0).max(100),
  aiAssistancePercent: z.number().min(0).max(100),
  wordCount: z.number().int().nonnegative(),
  wordCountStatus: z.enum(['within_standard', 'under_length', 'over_length']),
  checkedAt: z.string(),
  details: z.record(z.unknown()).optional(),
});

export type AutomatedChecksResult = z.infer<typeof AutomatedChecksResultSchema>;

export const SubmissionSchema = z.object({
  id: z.string().uuid(),
  publicationId: z.string(),
  publicationType: z.enum(['chapter', 'article', 'book']).default('chapter'),
  title: z.string().min(1),
  authorId: z.string(),
  authorName: z.string(),
  status: SubmissionStatusSchema.default('submitted'),
  lockedVersion: z.number().int().positive().default(1),
  lockedContentText: z.string(),
  lockedContentJson: z.union([z.record(z.unknown()), z.string()]).optional(),
  automatedChecks: AutomatedChecksResultSchema.optional(),
  assignedReviewerId: z.string().optional(),
  assignedReviewerName: z.string().optional(),
  dueDate: z.string().optional(),
  submittedAt: z.string(),
  updatedAt: z.string(),
});

export type Submission = z.infer<typeof SubmissionSchema>;

export const ReviewCommentSchema = z.object({
  id: z.string().uuid(),
  submissionId: z.string().uuid(),
  reviewerId: z.string(),
  reviewerName: z.string(),
  reviewerRole: z.string(),
  anchorSpan: z
    .object({
      from: z.number().int().nonnegative(),
      to: z.number().int().nonnegative(),
      selectedText: z.string(),
    })
    .optional(),
  commentText: z.string().min(1),
  recommendation: z
    .enum(['accept', 'minor_revision', 'major_revision', 'reject', 'neutral'])
    .default('neutral'),
  authorVisible: z.boolean().default(true),
  authorResponse: z.string().optional(),
  resolved: z.boolean().default(false),
  createdAt: z.string(),
});

export type ReviewComment = z.infer<typeof ReviewCommentSchema>;

export const EditorialDecisionSchema = z.object({
  id: z.string().uuid(),
  submissionId: z.string().uuid(),
  editorId: z.string(),
  editorName: z.string(),
  decision: z.enum(['accepted', 'revisions_requested', 'rejected']),
  rationale: z.string().min(10),
  decidedAt: z.string(),
});

export type EditorialDecision = z.infer<typeof EditorialDecisionSchema>;

export const CreateSubmissionRequestSchema = z.object({
  publicationId: z.string(),
  publicationType: z.enum(['chapter', 'article', 'book']).default('chapter'),
  title: z.string().min(1),
  contentText: z.string().min(20, 'Submission must contain at least 20 characters'),
  contentJson: z.union([z.record(z.unknown()), z.string()]).optional(),
});

export type CreateSubmissionRequest = z.infer<typeof CreateSubmissionRequestSchema>;

export const AssignReviewerRequestSchema = z.object({
  reviewerId: z.string(),
  reviewerName: z.string(),
  dueDate: z.string().optional(),
});

export type AssignReviewerRequest = z.infer<typeof AssignReviewerRequestSchema>;

export const AddReviewCommentRequestSchema = z.object({
  commentText: z.string().min(1),
  anchorSpan: z
    .object({
      from: z.number().int().nonnegative(),
      to: z.number().int().nonnegative(),
      selectedText: z.string(),
    })
    .optional(),
  recommendation: z
    .enum(['accept', 'minor_revision', 'major_revision', 'reject', 'neutral'])
    .default('neutral'),
  authorVisible: z.boolean().default(true),
});

export type AddReviewCommentRequest = z.infer<typeof AddReviewCommentRequestSchema>;

export const RespondToCommentRequestSchema = z.object({
  authorResponse: z.string().min(1),
});

export type RespondToCommentRequest = z.infer<typeof RespondToCommentRequestSchema>;

export const MakeDecisionRequestSchema = z.object({
  decision: z.enum(['accepted', 'revisions_requested', 'rejected']),
  rationale: z.string().min(10, 'Decision rationale must be at least 10 characters'),
});

export type MakeDecisionRequest = z.infer<typeof MakeDecisionRequestSchema>;

export const ResubmitRequestSchema = z.object({
  contentText: z.string().min(20),
  contentJson: z.union([z.record(z.unknown()), z.string()]).optional(),
  authorNotes: z.string().optional(),
});

export type ResubmitRequest = z.infer<typeof ResubmitRequestSchema>;

