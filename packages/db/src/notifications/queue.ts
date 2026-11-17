import type { NotificationPayload } from '@waims/types';

export interface QueuedJob {
  jobId: string;
  payload: NotificationPayload;
  attempts: number;
  maxAttempts: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  error?: string;
  enqueuedAt: string;
}

export class NotificationQueue {
  private jobs: Map<string, QueuedJob> = new Map();
  private maxRetries = 3;

  public reset(): void {
    this.jobs.clear();
  }

  public enqueue(payload: NotificationPayload): QueuedJob {
    const jobId = `job_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const job: QueuedJob = {
      jobId,
      payload,
      attempts: 0,
      maxAttempts: this.maxRetries,
      status: 'pending',
      enqueuedAt: new Date().toISOString(),
    };
    this.jobs.set(jobId, job);
    return job;
  }

  public async processQueue(
    handler: (payload: NotificationPayload) => Promise<void>
  ): Promise<{ processed: number; succeeded: number; failed: number }> {
    let succeeded = 0;
    let failed = 0;

    for (const job of this.jobs.values()) {
      if (job.status === 'pending') {
        job.status = 'processing';
        job.attempts += 1;

        try {
          await handler(job.payload);
          job.status = 'completed';
          succeeded++;
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Unknown queue processing error';
          job.error = message;
          if (job.attempts >= job.maxAttempts) {
            job.status = 'failed';
            failed++;
          } else {
            job.status = 'pending'; // retry on next tick
          }
        }
      }
    }

    return { processed: succeeded + failed, succeeded, failed };
  }

  public getJobs(): QueuedJob[] {
    return Array.from(this.jobs.values());
  }
}

export const defaultNotificationQueue = new NotificationQueue();
