import type {
  GitHubCreateIssueRequest,
  GitHubTriggerWorkflowRequest,
  GitHubMergePullRequestRequest,
  GitHubIssue,
  GitHubPullRequest,
  UserRole,
} from '@waims/types';
import { GitHubSyncClient, defaultGitHubSyncClient } from './sync_client';
import { logAuditEvent } from '../audit';

export class GitHubWriteService {
  private client: GitHubSyncClient;

  constructor(client: GitHubSyncClient = defaultGitHubSyncClient) {
    this.client = client;
  }

  /**
   * Transforms a user roadmap suggestion into a tracked GitHub Issue.
   */
  async createSuggestionIssue(
    input: GitHubCreateIssueRequest,
    context: { userId: string; userRole: UserRole; ipAddress?: string }
  ): Promise<GitHubIssue> {
    const issue = this.client.addIssue({
      title: input.title,
      state: 'open',
      labels: Array.from(new Set([...input.labels, 'suggestion'])),
      htmlUrl: `https://github.com/mr-vaibhav24/Waims-2/issues/${Date.now().toString().slice(-4)}`,
      author: context.userId,
    });

    void logAuditEvent({
      userId: context.userId,
      action: 'github.issue_created',
      resourceType: 'github_issue',
      resourceId: String(issue.number),
      details: { userRole: context.userRole, title: issue.title, labels: issue.labels },
      ipAddress: context.ipAddress,
    });

    return issue;
  }

  /**
   * Triggers a GitHub Actions workflow run via workflow_dispatch.
   * Super Admin only (OWASP A01).
   */
  async triggerWorkflowDispatch(
    input: GitHubTriggerWorkflowRequest,
    context: { userId: string; userRole: UserRole; ipAddress?: string }
  ): Promise<{ status: string; workflowId: string; ref: string }> {
    if (context.userRole !== 'super_admin') {
      throw new Error('Forbidden: Only Super Admins can trigger workflow runs');
    }

    void logAuditEvent({
      userId: context.userId,
      action: 'github.workflow_dispatched',
      resourceType: 'github_workflow',
      resourceId: input.workflowId,
      details: { userRole: context.userRole, ref: input.ref, inputs: input.inputs },
      ipAddress: context.ipAddress,
    });

    return {
      status: 'dispatched',
      workflowId: input.workflowId,
      ref: input.ref,
    };
  }

  /**
   * Merges an approved Pull Request whose CI checks have passed.
   * Super Admin only; enforces branch protection and CI gates (OWASP A08).
   */
  async mergePullRequest(
    input: GitHubMergePullRequestRequest,
    context: { userId: string; userRole: UserRole; ipAddress?: string }
  ): Promise<GitHubPullRequest> {
    if (context.userRole !== 'super_admin') {
      throw new Error('Forbidden: Only Super Admins can merge pull requests');
    }

    const pr = this.client.getPullRequest(input.pullNumber);
    if (!pr) {
      throw new Error(`Pull Request #${input.pullNumber} not found`);
    }

    if (pr.merged || pr.state === 'closed') {
      throw new Error(`Pull Request #${input.pullNumber} is already closed or merged`);
    }

    // Gated Merge Policy: Must have passing CI and approved review
    if (pr.ciStatus !== 'success') {
      throw new Error(
        `Gated merge rejected: PR #${input.pullNumber} has CI status '${pr.ciStatus}' (must be 'success')`
      );
    }

    if (pr.reviewStatus !== 'approved') {
      throw new Error(
        `Gated merge rejected: PR #${input.pullNumber} has review status '${pr.reviewStatus}' (must be 'approved')`
      );
    }

    // Execute merge
    const updated = this.client.updatePullRequest(input.pullNumber, {
      state: 'closed',
      merged: true,
    });

    if (!updated) {
      throw new Error('Failed to update PR merge state');
    }

    void logAuditEvent({
      userId: context.userId,
      action: 'github.pr_merged',
      resourceType: 'github_pr',
      resourceId: String(input.pullNumber),
      details: {
        userRole: context.userRole,
        mergeMethod: input.mergeMethod,
        headBranch: pr.headBranch,
        baseBranch: pr.baseBranch,
      },
      ipAddress: context.ipAddress,
    });

    return updated;
  }
}

export const defaultGitHubWriteService = new GitHubWriteService();

