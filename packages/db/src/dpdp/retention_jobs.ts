import type { RetentionPolicy } from '@waims/types';

export class RetentionJobManager {
  private policies: RetentionPolicy[] = [
    {
      policyId: 'ret_sessions',
      entityName: 'User Sessions',
      retentionDays: 30,
      action: 'purge',
      lastRunAt: new Date().toISOString(),
      recordsPurgedCount: 0,
    },
    {
      policyId: 'ret_search_queries',
      entityName: 'Ephemeral Search Logs',
      retentionDays: 90,
      action: 'anonymize',
      lastRunAt: new Date().toISOString(),
      recordsPurgedCount: 0,
    },
    {
      policyId: 'ret_unverified_signups',
      entityName: 'Unverified Registrations',
      retentionDays: 2, // 48 hours
      action: 'purge',
      lastRunAt: new Date().toISOString(),
      recordsPurgedCount: 0,
    },
  ];

  public getPolicies(): RetentionPolicy[] {
    return this.policies;
  }

  /**
   * Executes retention purge/anonymisation across candidate records.
   */
  public executeRetentionRun(
    policyId: string,
    records: Array<{ id: string; createdAt: string | Date }>
  ): { policy: RetentionPolicy; affectedIds: string[] } {
    const policy = this.policies.find((p) => p.policyId === policyId);
    if (!policy) throw new Error(`Retention policy ${policyId} not found`);

    const now = Date.now();
    const thresholdMs = policy.retentionDays * 24 * 60 * 60 * 1000;
    const affectedIds: string[] = [];

    for (const rec of records) {
      const createdTime = new Date(rec.createdAt).getTime();
      if (now - createdTime > thresholdMs) {
        affectedIds.push(rec.id);
      }
    }

    policy.recordsPurgedCount += affectedIds.length;
    policy.lastRunAt = new Date().toISOString();

    return { policy, affectedIds };
  }
}

