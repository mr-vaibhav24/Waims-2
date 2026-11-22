import { z } from 'zod';

export const BroadcastFormatSchema = z.enum(['studio', 'location', 'online']);
export type BroadcastFormat = z.infer<typeof BroadcastFormatSchema>;

export const BroadcastPipelineStageSchema = z.enum([
  'new',
  'prep_meeting',
  'scheduled',
  'recorded',
  'published'
]);
export type BroadcastPipelineStage = z.infer<typeof BroadcastPipelineStageSchema>;

export const QrateBandOrderSchema = z.enum(['B', 'B+', 'B++', 'A', 'A+', 'A++', 'A+++']);
export type QrateBandOrder = z.infer<typeof QrateBandOrderSchema>;

export interface BroadcastEligibilityResult {
  eligible: boolean;
  requiredBand: QrateBandOrder;
  requiredMinScore: number;
  currentBand: string | null;
  currentScore: number | null;
  assessorConfirmed: boolean;
  improvementGuidance: string[];
}

export interface BroadcastQuestionVersion {
  version: number;
  source: 'ai_gateway' | 'media_edit';
  questions: string[];
  editedBy: string;
  notes?: string;
  createdAt: string;
}

export interface BroadcastRequestRecord {
  id: string;
  requestNumber: string;
  authorId: string;
  authorName: string;
  authorEmail: string;
  publicationId: string;
  publicationTitle: string;
  publicationSummary: string;
  qrateBand: QrateBandOrder;
  qrateScore: number;
  topic: string;
  preferredFormat: BroadcastFormat;
  language: 'en' | 'hi' | 'bilingual';
  availabilityNotes: string;
  stage: BroadcastPipelineStage;
  scheduledBookingId: string | null;
  questionVersions: BroadcastQuestionVersion[];
  activeQuestionVersion: number | null;
  stageHistory: Array<{
    from: BroadcastPipelineStage | null;
    to: BroadcastPipelineStage;
    actorId: string;
    notes?: string;
    changedAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export const CreateBroadcastRequestSchema = z.object({
  publicationId: z.string().trim().min(1),
  publicationTitle: z.string().trim().min(3).max(240),
  publicationSummary: z.string().trim().min(20).max(4000),
  qrateBand: QrateBandOrderSchema,
  qrateScore: z.number().min(0).max(100),
  qrateAssessorConfirmed: z.boolean(),
  topic: z.string().trim().min(3).max(200),
  preferredFormat: BroadcastFormatSchema,
  language: z.enum(['en', 'hi', 'bilingual']).default('en'),
  availabilityNotes: z.string().trim().min(5).max(1000)
});
export type CreateBroadcastRequest = z.input<typeof CreateBroadcastRequestSchema>;

export const UpdateBroadcastStageRequestSchema = z.object({
  stage: BroadcastPipelineStageSchema,
  scheduledBookingId: z.string().trim().min(1).optional(),
  notes: z.string().trim().max(1000).optional()
});
export type UpdateBroadcastStageRequest = z.input<typeof UpdateBroadcastStageRequestSchema>;

export const EditBroadcastQuestionsRequestSchema = z.object({
  questions: z.array(z.string().trim().min(5).max(500)).min(5).max(25),
  notes: z.string().trim().max(500).optional()
});
export type EditBroadcastQuestionsRequest = z.input<typeof EditBroadcastQuestionsRequestSchema>;

// P5-T04: Broadcast Publishing (Portal + YouTube) & Audio Summary
export interface BroadcastChapter {
  title: string;
  timestamp: string;
  seconds: number;
}

export interface PublishedBroadcastEpisode {
  id: string;
  slug: string;
  title: string;
  description: string;
  youtubeId: string;
  audioUrl?: string;
  audioSummary?: string;
  keyTakeaways: string[];
  durationMinutes: number;
  publishedAt: string;
  authorId: string;
  authorName: string;
  authorDesignation: string;
  authorAvatarUrl?: string;
  publicationId?: string;
  publicationTitle?: string;
  qrateScore?: number;
  tags: string[];
  chapters: BroadcastChapter[];
  transcript: string;
  viewsCount: number;
}

export const UploadBroadcastMediaRequestSchema = z.object({
  title: z.string().trim().min(3).max(240),
  description: z.string().trim().min(10).max(4000),
  youtubeId: z.string().trim().min(5).max(30),
  audioUrl: z.string().url().optional().or(z.literal('')),
  audioSummary: z.string().trim().optional(),
  keyTakeaways: z.array(z.string().trim().min(3)).min(1).max(10),
  durationMinutes: z.number().int().min(1).max(300),
  authorId: z.string().trim().min(1),
  authorName: z.string().trim().min(2),
  authorDesignation: z.string().trim().min(2),
  publicationId: z.string().trim().optional(),
  publicationTitle: z.string().trim().optional(),
  qrateScore: z.number().min(0).max(100).optional(),
  tags: z.array(z.string().trim()).min(1),
  chapters: z.array(z.object({
    title: z.string().trim().min(2),
    timestamp: z.string().trim(),
    seconds: z.number().int().nonnegative()
  })).min(1),
  transcript: z.string().trim().min(20)
});
export type UploadBroadcastMediaRequest = z.input<typeof UploadBroadcastMediaRequestSchema>;

