import { z } from 'zod';

// ==============================================================================
// WAIMS 2.0 Screen APIs Types & Schemas (Task F5 for Claude's Screens)
// ==============================================================================

// P3-T05: Audio Add-ons
export const AudioAddonSchema = z.object({
  id: z.string().min(1),
  bookId: z.string().min(1),
  name: z.string().min(1),
  type: z.enum(['ai_narration', 'human_narration', 'read_along_sync']),
  price: z.number().int().nonnegative(),
  currency: z.string().default('INR'),
  status: z.enum(['available', 'ordered', 'in_progress', 'completed']).default('available'),
});
export type AudioAddon = z.infer<typeof AudioAddonSchema>;

export const OrderAudioAddonInputSchema = z.object({
  bookId: z.string().min(1),
  addonType: z.enum(['ai_narration', 'human_narration', 'read_along_sync']),
});
export type OrderAudioAddonInput = z.infer<typeof OrderAudioAddonInputSchema>;

// P3-T07: Reviews & Ratings
export const ReviewAuthorReplySchema = z.object({
  authorName: z.string().min(1),
  body: z.string().min(5).max(2000),
  repliedAt: z.string(),
});
export type ReviewAuthorReply = z.infer<typeof ReviewAuthorReplySchema>;

export const BookReviewSchema = z.object({
  id: z.string().min(1),
  bookId: z.string().min(1),
  userId: z.string().min(1),
  userName: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().min(3).max(120),
  body: z.string().min(10).max(2000),
  verifiedReader: z.boolean().default(false),
  helpfulVotes: z.number().int().default(0),
  reportedCount: z.number().int().default(0),
  authorReply: ReviewAuthorReplySchema.optional(),
  status: z.enum(['pending', 'approved', 'rejected']).default('pending'),
  createdAt: z.string(),
});
export type BookReview = z.infer<typeof BookReviewSchema>;

export const SubmitReviewInputSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().min(3).max(120),
  body: z.string().min(10).max(2000),
});
export type SubmitReviewInput = z.infer<typeof SubmitReviewInputSchema>;

export const ModerateReviewInputSchema = z.object({
  action: z.enum(['approve', 'reject', 'flag']),
});
export type ModerateReviewInput = z.infer<typeof ModerateReviewInputSchema>;

export const AuthorReplyInputSchema = z.object({
  body: z.string().min(5).max(2000),
});
export type AuthorReplyInput = z.infer<typeof AuthorReplyInputSchema>;

// P3-T08: Audio Badges
export const AudioBadgeSchema = z.object({
  bookId: z.string().min(1),
  hasAudio: z.boolean(),
  format: z.enum(['ai', 'human', 'read_along']).optional(),
  sampleUrl: z.string().optional(),
  durationMinutes: z.number().int().optional(),
});
export type AudioBadge = z.infer<typeof AudioBadgeSchema>;

// P4-T04: Institution Chapter Review
export const ChapterReviewActionSchema = z.object({
  chapterId: z.string().min(1),
  action: z.enum(['approve', 'trim', 'reorder', 'request_revision']),
  newOrder: z.number().int().optional(),
  feedback: z.string().max(1000).optional(),
});
export type ChapterReviewAction = z.infer<typeof ChapterReviewActionSchema>;

// P4-T06: Profile Builder Data & Guardrails
export const ALLOWED_PUCK_BLOCKS = [
  'hero',
  'about',
  'stats',
  'featured_books',
  'scholars_grid',
  'events',
  'contact',
  'rich_text',
  'gallery',
] as const;
export type AllowedPuckBlock = (typeof ALLOWED_PUCK_BLOCKS)[number];

export const ProfileBuilderVersionSchema = z.object({
  version: z.number().int().positive(),
  puckBlocks: z.record(z.unknown()),
  publishedAt: z.string(),
  publishedBy: z.string().default('admin'),
  changelog: z.string().optional(),
});
export type ProfileBuilderVersion = z.infer<typeof ProfileBuilderVersionSchema>;

export const ProfileBuilderDataSchema = z.object({
  institutionId: z.string().min(1),
  version: z.number().int().default(1),
  puckBlocks: z.record(z.unknown()),
  published: z.boolean().default(false),
  versions: z.array(ProfileBuilderVersionSchema).default([]),
  updatedAt: z.string(),
});
export type ProfileBuilderData = z.infer<typeof ProfileBuilderDataSchema>;

export const ProfileBuilderPublishInputSchema = z.object({
  publishedBy: z.string().default('admin'),
  changelog: z.string().max(500).optional(),
});
export type ProfileBuilderPublishInput = z.infer<typeof ProfileBuilderPublishInputSchema>;

export const ProfileBuilderRollbackInputSchema = z.object({
  version: z.number().int().positive(),
});
export type ProfileBuilderRollbackInput = z.infer<typeof ProfileBuilderRollbackInputSchema>;

export function validateProfileBuilderGuardrails(puckBlocks: Record<string, unknown>): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const serialized = JSON.stringify(puckBlocks);

  // Security guardrail: no raw script or executable markup
  const dangerousPatterns = [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /javascript:/gi,
    /onload\s*=/gi,
    /onerror\s*=/gi,
    /<iframe\b/gi,
  ];
  for (const pattern of dangerousPatterns) {
    if (pattern.test(serialized)) {
      errors.push('Raw scripts, inline event handlers, and iframes are strictly forbidden by design guardrails.');
      break;
    }
  }

  // Allowed blocks guardrail
  for (const [key, val] of Object.entries(puckBlocks)) {
    if (key === 'root') continue;
    if (typeof val === 'object' && val !== null) {
      const block = val as { type?: unknown };
      if (typeof block.type === 'string' && !ALLOWED_PUCK_BLOCKS.includes(block.type as AllowedPuckBlock)) {
        errors.push(`Disallowed block type "${block.type}". Allowed blocks: ${ALLOWED_PUCK_BLOCKS.join(', ')}.`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

// P4-T07: Institution Research Metrics & NAAC/NBA/NIRF Exports
export const ResearchPublicationRecordSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  authors: z.array(z.string()).min(1),
  department: z.string().min(1),
  publicationType: z.enum(['book', 'article', 'monograph', 'conference_proceeding', 'periodical_issue']),
  identifier: z.string().min(1),
  doi: z.string().optional(),
  year: z.number().int().positive(),
  qrateScore: z.number().min(0).max(100),
  qrateBand: z.string(),
  openAccess: z.boolean(),
  citations: z.number().int().nonnegative().default(0),
});
export type ResearchPublicationRecord = z.infer<typeof ResearchPublicationRecordSchema>;

export const InstitutionResearchMetricsSchema = z.object({
  institutionId: z.string().min(1),
  institutionName: z.string(),
  totalPublications: z.number().int().nonnegative(),
  totalCitations: z.number().int().nonnegative(),
  averageQrateScore: z.number().min(0).max(100),
  openAccessCount: z.number().int().nonnegative(),
  openAccessRatio: z.number().min(0).max(1),
  facultyScholarsCount: z.number().int().nonnegative(),
  activeProjectsCount: z.number().int().nonnegative(),
  byDepartment: z.array(z.object({ department: z.string(), count: z.number().int() })),
  byYear: z.array(z.object({ year: z.number().int(), count: z.number().int() })),
  qrateDistribution: z.record(z.number().int()),
  generatedAt: z.string(),
});
export type InstitutionResearchMetrics = z.infer<typeof InstitutionResearchMetricsSchema>;

// P5-T04: Broadcast Media Upload & Audio Summary
export const BroadcastChapterSchema = z.object({
  timeSeconds: z.number().int().nonnegative(),
  title: z.string().min(1).max(200),
});
export type BroadcastChapter = z.infer<typeof BroadcastChapterSchema>;

export const BroadcastMediaRecordSchema = z.object({
  id: z.string().min(1),
  broadcastId: z.string().min(1),
  videoUrl: z.string().url(),
  youtubeUrl: z.string().url().optional(),
  durationSeconds: z.number().int().positive(),
  transcript: z.string().min(10),
  chapters: z.array(BroadcastChapterSchema).default([]),
  audioSummaryUrl: z.string().url().optional(),
  audioSummaryDurationSeconds: z.number().int().positive().optional(),
  keyTakeaways: z.array(z.string()).default([]),
  uploadedBy: z.string().default('media_team'),
  status: z.enum(['processing', 'ready']).default('ready'),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type BroadcastMediaRecord = z.infer<typeof BroadcastMediaRecordSchema>;

export const SaveBroadcastMediaInputSchema = z.object({
  videoUrl: z.string().url(),
  youtubeUrl: z.string().url().optional(),
  durationSeconds: z.number().int().positive(),
  transcript: z.string().min(10),
  chapters: z.array(BroadcastChapterSchema).default([]),
  audioSummaryUrl: z.string().url().optional(),
  audioSummaryDurationSeconds: z.number().int().positive().optional(),
  keyTakeaways: z.array(z.string()).default([]),
  status: z.enum(['processing', 'ready']).default('ready'),
});
export type SaveBroadcastMediaInput = z.infer<typeof SaveBroadcastMediaInputSchema>;

// P5-T09: Press Release Add-on & Review Flow
export const PressReleaseStatusSchema = z.enum([
  'draft',
  'ordered',
  'under_review',
  'approved',
  'distributed',
  'rejected',
]);
export type PressReleaseStatus = z.infer<typeof PressReleaseStatusSchema>;

export const PressReleaseSchema = z.object({
  id: z.string().min(1),
  bookId: z.string().min(1),
  headline: z.string().min(5).max(180),
  body: z.string().min(20).max(5000),
  targetOutlets: z.array(z.string()).default([]),
  status: PressReleaseStatusSchema.default('draft'),
  editorNotes: z.string().optional(),
  reviewedBy: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});
export type PressRelease = z.infer<typeof PressReleaseSchema>;

export const OrderPressReleaseInputSchema = z.object({
  bookId: z.string().min(1),
  headline: z.string().min(5).max(180),
  body: z.string().min(20).max(5000),
  targetOutlets: z.array(z.string()).default([]),
  paymentMethod: z.enum(['razorpay', 'invoice', 'plan_credit']).default('razorpay'),
  paymentId: z.string().optional(),
});
export type OrderPressReleaseInput = z.infer<typeof OrderPressReleaseInputSchema>;

export const UpdatePressReleaseStatusInputSchema = z.object({
  status: PressReleaseStatusSchema,
  editorNotes: z.string().max(1000).optional(),
  reviewedBy: z.string().optional(),
});
export type UpdatePressReleaseStatusInput = z.infer<typeof UpdatePressReleaseStatusInputSchema>;

export function generateNewsArticleJsonLd(pr: PressRelease, canonicalUrl: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: pr.headline,
    description: pr.body.slice(0, 200),
    datePublished: pr.createdAt,
    dateModified: pr.updatedAt || pr.createdAt,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    author: {
      '@type': 'Organization',
      name: 'WAIMS Press Wire',
    },
    publisher: {
      '@type': 'Organization',
      name: 'WAIMS 2.0 Academic Publishing',
      logo: {
        '@type': 'ImageObject',
        url: 'https://waims.org/assets/logo.png',
      },
    },
  };
}

// P6-T05: Copyright Registration Add-on & Tracking
export const CopyrightDocumentsChecklistSchema = z.object({
  authorNoc: z.boolean().default(false),
  manuscriptCopy: z.boolean().default(false),
  idProof: z.boolean().default(false),
  powerOfAttorney: z.boolean().default(false),
});
export type CopyrightDocumentsChecklist = z.infer<typeof CopyrightDocumentsChecklistSchema>;

export const CopyrightTrackingStatusSchema = z.enum([
  'draft',
  'ordered',
  'submitted',
  'filed',
  'under_process',
  'registered',
  'rejected',
]);
export type CopyrightTrackingStatus = z.infer<typeof CopyrightTrackingStatusSchema>;

export const CopyrightTrackingHistoryItemSchema = z.object({
  status: CopyrightTrackingStatusSchema,
  timestamp: z.string(),
  notes: z.string().optional(),
  updatedBy: z.string(),
});
export type CopyrightTrackingHistoryItem = z.infer<typeof CopyrightTrackingHistoryItemSchema>;

export const CopyrightRegistrationSchema = z.object({
  id: z.string().min(1),
  bookId: z.string().min(1),
  diaryNumber: z.string().optional(),
  status: CopyrightTrackingStatusSchema.default('draft'),
  filedAt: z.string().optional(),
  certificateUrl: z.string().optional(),
  statusNotes: z.string().optional(),
  documentsChecklist: CopyrightDocumentsChecklistSchema.default({
    authorNoc: false,
    manuscriptCopy: false,
    idProof: false,
    powerOfAttorney: false,
  }),
  trackingHistory: z.array(CopyrightTrackingHistoryItemSchema).default([]),
  disclaimer: z.string().default('WAIMS assists with registration; all copyright remains exclusively with the author.'),
  updatedAt: z.string().optional(),
});
export type CopyrightRegistration = z.infer<typeof CopyrightRegistrationSchema>;

export const UpdateCopyrightTrackingInputSchema = z.object({
  status: CopyrightTrackingStatusSchema,
  diaryNumber: z.string().optional(),
  certificateUrl: z.string().url().optional(),
  statusNotes: z.string().max(1000).optional(),
  documentsChecklist: CopyrightDocumentsChecklistSchema.partial().optional(),
});
export type UpdateCopyrightTrackingInput = z.infer<typeof UpdateCopyrightTrackingInputSchema>;

// P7-T09: Journal & Magazine Periodicals
export const PeriodicalArticleItemSchema = z.object({
  title: z.string().min(1).max(300),
  authors: z.array(z.string()).min(1),
  doi: z.string().optional(),
  pages: z.string().optional(),
});
export type PeriodicalArticleItem = z.infer<typeof PeriodicalArticleItemSchema>;

export const PeriodicalIssueSchema = z.object({
  id: z.string().min(1),
  periodicalId: z.string().min(1),
  volume: z.number().int().positive(),
  issueNumber: z.number().int().positive(),
  title: z.string().min(1).max(255),
  theme: z.string().optional(),
  publicationDate: z.string(),
  issn: z.string().optional(),
  articlesCount: z.number().int().nonnegative().default(0),
  articles: z.array(PeriodicalArticleItemSchema).default([]),
  status: z.enum(['draft', 'published']).default('published'),
});
export type PeriodicalIssue = z.infer<typeof PeriodicalIssueSchema>;

export const CreatePeriodicalIssueInputSchema = z.object({
  volume: z.number().int().positive(),
  issueNumber: z.number().int().positive(),
  title: z.string().min(1).max(255),
  theme: z.string().optional(),
  publicationDate: z.string(),
  issn: z.string().optional(),
  articles: z.array(PeriodicalArticleItemSchema).default([]),
  status: z.enum(['draft', 'published']).default('published'),
});
export type CreatePeriodicalIssueInput = z.infer<typeof CreatePeriodicalIssueInputSchema>;

export const CallForPapersSchema = z.object({
  id: z.string().min(1),
  periodicalId: z.string().min(1),
  title: z.string().min(5).max(255),
  description: z.string().min(20).max(5000),
  topics: z.array(z.string()).min(1),
  deadline: z.string(),
  submissionGuidelines: z.string().optional(),
  guestEditors: z.array(z.string()).default([]),
  status: z.enum(['open', 'closed']).default('open'),
  createdAt: z.string().optional(),
});
export type CallForPapers = z.infer<typeof CallForPapersSchema>;

export const CreateCallForPapersInputSchema = z.object({
  title: z.string().min(5).max(255),
  description: z.string().min(20).max(5000),
  topics: z.array(z.string()).min(1),
  deadline: z.string(),
  submissionGuidelines: z.string().optional(),
  guestEditors: z.array(z.string()).default([]),
});
export type CreateCallForPapersInput = z.infer<typeof CreateCallForPapersInputSchema>;

