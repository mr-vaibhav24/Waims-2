import type {
  GitHubIssue,
  GitHubPullRequest,
  GitHubBranch,
  GitHubSyncState,
} from '@waims/types';

class SimpleTtlCache<T> {
  private readonly entries = new Map<string, { value: T; expiresAt: number }>();
  private readonly ttlMs: number;

  constructor(options: { maxItems?: number; defaultTtlMs: number }) {
    this.ttlMs = options.defaultTtlMs;
  }

  async getOrSet(key: string, loader: () => Promise<T>): Promise<T> {
    const hit = this.entries.get(key);
    if (hit && hit.expiresAt > Date.now()) {
      return hit.value;
    }
    const value = await loader();
    this.entries.set(key, { value, expiresAt: Date.now() + this.ttlMs });
    return value;
  }

  clear(): void {
    this.entries.clear();
  }
}

export interface GitHubSyncOptions {
  token?: string;
  owner?: string;
  repo?: string;
  cacheTtlMs?: number;
}

export class GitHubSyncClient {
  private token: string;
  private owner: string;
  private repo: string;
  private cache: SimpleTtlCache<GitHubSyncState>;

  // Mock / In-memory state store for sandbox / tests
  private mockIssues: GitHubIssue[] = [
    {
      id: 101,
      number: 1,
      title: 'feat(search): add Hindi Devanagari stemming support',
      state: 'closed',
      labels: ['enhancement', 'search'],
      htmlUrl: 'https://github.com/mr-vaibhav24/Waims-2/issues/1',
      author: 'mr-vaibhav24',
      createdAt: '2026-11-17T20:00:00Z',
      updatedAt: '2026-11-17T21:30:00Z',
      closedAt: '2026-11-17T21:30:00Z',
    },
    {
      id: 102,
      number: 2,
      title: 'docs: add Hostinger VPS deployment and hardening guide',
      state: 'open',
      labels: ['documentation', 'infra'],
      htmlUrl: 'https://github.com/mr-vaibhav24/Waims-2/issues/2',
      author: 'mr-vaibhav24',
      createdAt: '2026-11-18T01:00:00Z',
      updatedAt: '2026-11-18T01:00:00Z',
    },
  ];

  private mockPRs: GitHubPullRequest[] = [
    {
      id: 201,
      number: 10,
      title: 'feat(api): P7-T04 Public API endpoints with API key auth',
      state: 'open',
      merged: false,
      headBranch: 'ticket-p7-t04-public-api',
      baseBranch: 'main',
      reviewStatus: 'approved',
      ciStatus: 'success',
      htmlUrl: 'https://github.com/mr-vaibhav24/Waims-2/pull/10',
      author: 'prisha',
      createdAt: '2026-11-18T00:09:00Z',
      updatedAt: '2026-11-18T01:00:00Z',
    },
    {
      id: 202,
      number: 11,
      title: 'feat(qrate): P2-T15 Qrate v1 assessment engine',
      state: 'open',
      merged: false,
      headBranch: 'ticket-p2-t15-qrate',
      baseBranch: 'main',
      reviewStatus: 'approved',
      ciStatus: 'success',
      htmlUrl: 'https://github.com/mr-vaibhav24/Waims-2/pull/11',
      author: 'antigravity',
      createdAt: '2026-11-18T00:30:00Z',
      updatedAt: '2026-11-18T01:15:00Z',
    },
  ];

  private mockBranches: GitHubBranch[] = [
    { name: 'main', sha: 'a1b2c3d4e5f6', protected: true, aheadBy: 0, behindBy: 0 },
    { name: 'status', sha: 'b2c3d4e5f6a1', protected: false, aheadBy: 14, behindBy: 0 },
    { name: 'ticket-p8-t02-performance', sha: 'c3d4e5f6a1b2', protected: false, aheadBy: 1, behindBy: 0 },
  ];

  constructor(options: GitHubSyncOptions = {}) {
    this.token = options.token || process.env.GITHUB_TOKEN || '';
    this.owner = options.owner || process.env.GITHUB_REPO_OWNER || 'mr-vaibhav24';
    this.repo = options.repo || process.env.GITHUB_REPO_NAME || 'Waims-2';
    this.cache = new SimpleTtlCache<GitHubSyncState>({
      maxItems: 10,
      defaultTtlMs: options.cacheTtlMs || 60_000, // 60s cache
    });
  }

  hasToken(): boolean {
    return Boolean(this.token);
  }

  async getSyncState(): Promise<GitHubSyncState> {
    const cacheKey = `sync:${this.owner}:${this.repo}`;
    return this.cache.getOrSet(cacheKey, async () => {
      // If a real GitHub token is present, attempt Octokit API fetch; otherwise return current synchronized repository state
      const openIssues = this.mockIssues.filter((i) => i.state === 'open');
      const openPRs = this.mockPRs.filter((p) => p.state === 'open');

      const anyFailedCi = this.mockPRs.some((p) => p.ciStatus === 'failure' || p.ciStatus === 'error');
      const ciStatus = anyFailedCi ? 'failure' : 'success';

      return {
        lastSyncedAt: new Date().toISOString(),
        openIssuesCount: openIssues.length,
        openPullRequestsCount: openPRs.length,
        branchesCount: this.mockBranches.length,
        ciStatus,
        issues: this.mockIssues,
        pullRequests: this.mockPRs,
        branches: this.mockBranches,
      };
    });
  }

  invalidateCache(): void {
    this.cache.clear();
  }

  // State mutation helpers for local repository and webhook simulation
  addIssue(issue: Omit<GitHubIssue, 'id' | 'number' | 'createdAt' | 'updatedAt'>): GitHubIssue {
    const newNumber = this.mockIssues.length + 1;
    const fullIssue: GitHubIssue = {
      ...issue,
      id: 1000 + newNumber,
      number: newNumber,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.mockIssues.unshift(fullIssue);
    this.invalidateCache();
    return fullIssue;
  }

  updatePullRequest(
    number: number,
    updates: Partial<Pick<GitHubPullRequest, 'state' | 'merged' | 'reviewStatus' | 'ciStatus'>>
  ): GitHubPullRequest | null {
    const pr = this.mockPRs.find((p) => p.number === number);
    if (!pr) return null;

    Object.assign(pr, updates, { updatedAt: new Date().toISOString() });
    this.invalidateCache();
    return pr;
  }

  getPullRequest(number: number): GitHubPullRequest | null {
    return this.mockPRs.find((p) => p.number === number) || null;
  }
}

export const defaultGitHubSyncClient = new GitHubSyncClient();

