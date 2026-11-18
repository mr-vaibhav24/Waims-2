import { describe, it, expect, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import {
  verifyGitHubWebhookSignature,
  GitHubSyncClient,
  GitHubWriteService,
} from './index';

describe('P0-T11 GitHub Sync Service & Webhook Automation Suite', () => {
  const SECRET = 'test-github-webhook-secret-12345';

  function signPayload(body: string, secret = SECRET): string {
    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(body);
    return `sha256=${hmac.digest('hex')}`;
  }

  describe('Webhook Signature Verification (HMAC-SHA256)', () => {
    it('verifies a valid signature successfully', () => {
      const payload = JSON.stringify({ action: 'opened', issue: { number: 42 } });
      const sig = signPayload(payload);

      expect(verifyGitHubWebhookSignature(payload, sig, SECRET)).toBe(true);
    });

    it('rejects an invalid or tampered body', () => {
      const original = JSON.stringify({ action: 'opened', issue: { number: 42 } });
      const tampered = JSON.stringify({ action: 'opened', issue: { number: 99 } });
      const sig = signPayload(original);

      expect(verifyGitHubWebhookSignature(tampered, sig, SECRET)).toBe(false);
    });

    it('rejects when signed with the wrong secret', () => {
      const payload = JSON.stringify({ action: 'opened' });
      const sig = signPayload(payload, 'wrong-secret');

      expect(verifyGitHubWebhookSignature(payload, sig, SECRET)).toBe(false);
    });

    it('rejects missing or malformed signature headers', () => {
      const payload = JSON.stringify({ action: 'opened' });
      expect(verifyGitHubWebhookSignature(payload, null, SECRET)).toBe(false);
      expect(verifyGitHubWebhookSignature(payload, '', SECRET)).toBe(false);
      expect(verifyGitHubWebhookSignature(payload, 'invalid-prefix-1234', SECRET)).toBe(false);
    });
  });

  describe('GitHubSyncClient & Caching', () => {
    let client: GitHubSyncClient;

    beforeEach(() => {
      client = new GitHubSyncClient({ cacheTtlMs: 100 });
    });

    it('fetches synchronized repository state with issues, PRs, and branches', async () => {
      const state = await client.getSyncState();
      expect(state.issues.length).toBeGreaterThan(0);
      expect(state.pullRequests.length).toBeGreaterThan(0);
      expect(state.branches.length).toBeGreaterThan(0);
      expect(state.ciStatus).toBe('success');
      expect(state.openIssuesCount).toBeGreaterThan(0);
    });

    it('serves cached state on subsequent calls', async () => {
      const s1 = await client.getSyncState();
      const s2 = await client.getSyncState();
      expect(s1.lastSyncedAt).toBe(s2.lastSyncedAt);
    });

    it('invalidates cache and reflects newly added issues', async () => {
      await client.getSyncState();

      client.addIssue({
        title: 'New Roadmap Feature Request',
        state: 'open',
        labels: ['feature'],
        htmlUrl: 'https://github.com/mr-vaibhav24/Waims-2/issues/999',
        author: 'author-user-id',
      });

      const fresh = await client.getSyncState();
      expect(fresh.issues.some((i) => i.title === 'New Roadmap Feature Request')).toBe(true);
    });
  });

  describe('GitHubWriteService: Gated Merges, Workflow Dispatch & RBAC', () => {
    let client: GitHubSyncClient;
    let service: GitHubWriteService;

    beforeEach(() => {
      client = new GitHubSyncClient();
      service = new GitHubWriteService(client);
    });

    it('creates suggestion issues with suggestion label and audit logging', async () => {
      const issue = await service.createSuggestionIssue(
        { title: 'Support EPUB reading mode in mobile browser', body: 'User requested feature', labels: ['reader'] },
        { userId: 'user-author-1', userRole: 'author', ipAddress: '127.0.0.1' }
      );

      expect(issue.title).toBe('Support EPUB reading mode in mobile browser');
      expect(issue.labels).toContain('suggestion');
      expect(issue.labels).toContain('reader');
    });

    it('allows Super Admin to trigger workflow dispatch', async () => {
      const result = await service.triggerWorkflowDispatch(
        { workflowId: 'ci.yml', ref: 'main' },
        { userId: 'admin-1', userRole: 'super_admin' }
      );

      expect(result.status).toBe('dispatched');
      expect(result.workflowId).toBe('ci.yml');
    });

    it('forbids non-Super Admin from triggering workflow dispatch', async () => {
      await expect(
        service.triggerWorkflowDispatch(
          { workflowId: 'ci.yml', ref: 'main' },
          { userId: 'author-1', userRole: 'author' }
        )
      ).rejects.toThrow('Forbidden: Only Super Admins');
    });

    it('successfully merges an approved green PR for Super Admin', async () => {
      // PR #11 has reviewStatus: 'approved' and ciStatus: 'success'
      const mergedPr = await service.mergePullRequest(
        { pullNumber: 11, mergeMethod: 'squash' },
        { userId: 'admin-1', userRole: 'super_admin' }
      );

      expect(mergedPr.merged).toBe(true);
      expect(mergedPr.state).toBe('closed');
    });

    it('strictly rejects merging a PR if CI checks are failing or pending', async () => {
      // Modify PR #11 to have failing CI
      client.updatePullRequest(11, { ciStatus: 'failure', merged: false, state: 'open' });

      await expect(
        service.mergePullRequest(
          { pullNumber: 11, mergeMethod: 'squash' },
          { userId: 'admin-1', userRole: 'super_admin' }
        )
      ).rejects.toThrow('Gated merge rejected: PR #11 has CI status');
    });

    it('strictly rejects merging a PR if review status is not approved', async () => {
      // Modify PR #11 to have changes_requested review
      client.updatePullRequest(11, { ciStatus: 'success', reviewStatus: 'changes_requested', merged: false, state: 'open' });

      await expect(
        service.mergePullRequest(
          { pullNumber: 11, mergeMethod: 'squash' },
          { userId: 'admin-1', userRole: 'super_admin' }
        )
      ).rejects.toThrow('Gated merge rejected: PR #11 has review status');
    });

    it('forbids non-Super Admin roles from merging PRs', async () => {
      await expect(
        service.mergePullRequest(
          { pullNumber: 11, mergeMethod: 'squash' },
          { userId: 'reader-1', userRole: 'reader' }
        )
      ).rejects.toThrow('Forbidden: Only Super Admins');
    });
  });
});

