import type { SubmissionStatus } from '@waims/types';

/** Status badge tone + label for submissions (shared by queue and detail). */
export const STATUS_BADGE: Record<SubmissionStatus, [string, string]> = {
  draft: ['', 'Draft'], submitted: ['info', 'New'], in_review: ['brand', 'In review'],
  revisions_requested: ['warn', 'Revisions'], accepted: ['ok', 'Accepted'], rejected: ['danger', 'Rejected'],
};
