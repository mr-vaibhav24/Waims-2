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
  format: z.enum(['ai', 'human', 'read_along', 'summary', 'broadcast']).optional(),
  sampleUrl: z.string().optional(),
  durationMinutes: z.number().int().optional(),
  title: z.string().optional(),
  authorName: z.string().optional(),
  language: z.string().optional(),
  stream: z.string().optional(),
  coverUrl: z.string().optional(),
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

// P4-T06: Profile Builder Data
export const ProfileBuilderDataSchema = z.object({
  institutionId: z.string().min(1),
  version: z.number().int().default(1),
  puckBlocks: z.record(z.unknown()),
  published: z.boolean().default(false),
  updatedAt: z.string(),
});
export type ProfileBuilderData = z.infer<typeof ProfileBuilderDataSchema>;

// P5-T09: Press Release Add-on
export const PressReleaseSchema = z.object({
  id: z.string().min(1),
  bookId: z.string().min(1),
  headline: z.string().min(5).max(180),
  body: z.string().min(20).max(5000),
  targetOutlets: z.array(z.string()).default([]),
  status: z.enum(['draft', 'ordered', 'distributed']).default('draft'),
  createdAt: z.string(),
});
export type PressRelease = z.infer<typeof PressReleaseSchema>;

// P6-T05: Copyright Registration Add-on
export const CopyrightRegistrationSchema = z.object({
  id: z.string().min(1),
  bookId: z.string().min(1),
  diaryNumber: z.string().optional(),
  status: z.enum(['draft', 'submitted', 'under_process', 'registered', 'rejected']).default('draft'),
  filedAt: z.string().optional(),
  certificateUrl: z.string().optional(),
});
export type CopyrightRegistration = z.infer<typeof CopyrightRegistrationSchema>;

// P7-T09: Journal & Magazine Periodicals
export const PeriodicalSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  type: z.enum(['journal', 'magazine']),
  issn: z.string().min(8),
  frequency: z.string(),
  description: z.string(),
  editorialBoard: z.array(z.string()).default([]),
  currentVolume: z.number().int().positive(),
  latestIssue: z.number().int().positive(),
});
export type Periodical = z.infer<typeof PeriodicalSchema>;

export const PeriodicalIssueSchema = z.object({
  id: z.string().min(1),
  periodicalId: z.string().min(1),
  volume: z.number().int().positive(),
  issueNumber: z.number().int().positive(),
  title: z.string().min(1).max(255),
  publicationDate: z.string(),
  articlesCount: z.number().int().nonnegative().default(0),
});
export type PeriodicalIssue = z.infer<typeof PeriodicalIssueSchema>;

export const CallForPapersSchema = z.object({
  id: z.string().min(1),
  periodicalId: z.string().min(1),
  title: z.string().min(5).max(255),
  description: z.string().min(20).max(5000),
  topics: z.array(z.string()),
  deadline: z.string(),
  status: z.enum(['open', 'closed']).default('open'),
});
export type CallForPapers = z.infer<typeof CallForPapersSchema>;

// P4-T07: Institution Research Output & Accreditation
export const InstitutionResearchPublicationSchema = z.object({
  id: z.string().min(1),
  institutionId: z.string().min(1),
  title: z.string().min(1),
  authors: z.array(z.string()).min(1),
  department: z.string().min(1),
  year: z.number().int(),
  type: z.enum(['book', 'monograph', 'edited_volume', 'conference_proceeding']),
  isbn: z.string().optional(),
  doi: z.string().optional(),
  qrateGrade: z.enum(['A+', 'A', 'B', 'Pending']).default('A'),
  publisher: z.string().default('WAIMS Academic Press'),
  views: z.number().int().nonnegative().default(0),
  reads: z.number().int().nonnegative().default(0),
  listenMinutes: z.number().nonnegative().default(0),
  citationCount: z.number().int().nonnegative().default(0),
  publishedAt: z.string(),
});
export type InstitutionResearchPublication = z.infer<typeof InstitutionResearchPublicationSchema>;

export interface InstitutionResearchSummary {
  institutionId: string;
  totalPublications: number;
  isbnCount: number;
  doiCount: number;
  activeScholars: number;
  qrateDistribution: {
    'A+': number;
    'A': number;
    'B': number;
    'Pending': number;
  };
  totalViews: number;
  totalReads: number;
  totalListenMinutes: number;
  departments: string[];
  years: number[];
}

