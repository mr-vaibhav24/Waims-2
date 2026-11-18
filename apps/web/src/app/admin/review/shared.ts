import type { SubmissionStatus } from '@waims/types';

/** Status badge tone + label for submissions (shared by queue and detail). */
export const STATUS_BADGE: Record<SubmissionStatus, [string, string]> = {
  draft: ['', 'Draft'], submitted: ['info', 'New'], in_review: ['brand', 'In review'],
  revisions_requested: ['warn', 'Revisions'], accepted: ['ok', 'Accepted'], rejected: ['danger', 'Rejected'],
};

export const QRATE_STATUS: Record<string, [string, string]> = {
  ai_draft: ['info', 'AI draft'], under_review: ['warn', 'In review'], confirmed: ['ok', 'Confirmed'],
  appealed: ['danger', 'Appealed'], finalized: ['ok', 'Final'],
};
