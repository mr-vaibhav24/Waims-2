import { z } from 'zod';

export const GitHubIssueSchema = z.object({
  id: z.number().int(),
  number: z.number().int(),
  title: z.string(),
  state: z.enum(['open', 'closed']),
  labels: z.array(z.string()),
  htmlUrl: z.string().url(),
  author: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  closedAt: z.string().nullable().optional(),
});
export type GitHubIssue = z.infer<typeof GitHubIssueSchema>;

export const GitHubPullRequestSchema = z.object({
  id: z.number().int(),
  number: z.number().int(),
  title: z.string(),
  state: z.enum(['open', 'closed']),
  merged: z.boolean().default(false),
  headBranch: z.string(),
  baseBranch: z.string(),
  reviewStatus: z.enum(['pending', 'approved', 'changes_requested', 'commented']).default('pending'),
  ciStatus: z.enum(['pending', 'success', 'failure', 'error']).default('pending'),
  htmlUrl: z.string().url(),
  author: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type GitHubPullRequest = z.infer<typeof GitHubPullRequestSchema>;

export const GitHubCheckRunSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  status: z.enum(['queued', 'in_progress', 'completed']),
  conclusion: z.enum(['success', 'failure', 'neutral', 'cancelled', 'skipped', 'timed_out', 'action_required']).nullable(),
  startedAt: z.string().nullable().optional(),
  completedAt: z.string().nullable().optional(),
  htmlUrl: z.string().url().optional(),
});
export type GitHubCheckRun = z.infer<typeof GitHubCheckRunSchema>;

export const GitHubBranchSchema = z.object({
  name: z.string(),
  sha: z.string(),
  protected: z.boolean().default(false),
  aheadBy: z.number().int().default(0),
  behindBy: z.number().int().default(0),
});
export type GitHubBranch = z.infer<typeof GitHubBranchSchema>;

export const GitHubSyncStateSchema = z.object({
  lastSyncedAt: z.string(),
  openIssuesCount: z.number().int(),
  openPullRequestsCount: z.number().int(),
  branchesCount: z.number().int(),
  ciStatus: z.enum(['success', 'failure', 'pending']),
  issues: z.array(GitHubIssueSchema),
  pullRequests: z.array(GitHubPullRequestSchema),
  branches: z.array(GitHubBranchSchema),
});
export type GitHubSyncState = z.infer<typeof GitHubSyncStateSchema>;

export const GitHubCreateIssueRequestSchema = z.object({
  title: z.string().min(3).max(200),
  body: z.string().min(5),
  labels: z.array(z.string()).default(['suggestion']),
});
export type GitHubCreateIssueRequest = z.infer<typeof GitHubCreateIssueRequestSchema>;

export const GitHubTriggerWorkflowRequestSchema = z.object({
  workflowId: z.string().default('ci.yml'),
  ref: z.string().default('main'),
  inputs: z.record(z.string()).optional(),
});
export type GitHubTriggerWorkflowRequest = z.infer<typeof GitHubTriggerWorkflowRequestSchema>;

export const GitHubMergePullRequestRequestSchema = z.object({
  pullNumber: z.number().int().positive(),
  commitTitle: z.string().optional(),
  mergeMethod: z.enum(['merge', 'squash', 'rebase']).default('squash'),
});
export type GitHubMergePullRequestRequest = z.infer<typeof GitHubMergePullRequestRequestSchema>;

