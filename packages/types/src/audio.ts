import { z } from 'zod';

export const AudioChapterInputSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  paragraphs: z.array(z.string().min(1)).min(1),
});
export type AudioChapterInput = z.infer<typeof AudioChapterInputSchema>;

export const CreateAudiobookJobRequestSchema = z.object({
  bookId: z.string().min(1),
  title: z.string().min(1),
  chapters: z.array(AudioChapterInputSchema).min(1),
  language: z.enum(['en', 'hi']).default('en'),
  voiceGender: z.enum(['female', 'male']).default('female'),
  speakingRate: z.number().min(0.5).max(2.0).default(1.0),
  summaryMode: z.boolean().default(false),
  preferredEngine: z.string().default('indic_parler'),
  fallbackEngine: z.string().default('sarvam_bulbul'),
});
export type CreateAudiobookJobRequest = z.infer<typeof CreateAudiobookJobRequestSchema>;

export const ChapterAudioManifestSchema = z.object({
  chapterId: z.string(),
  title: z.string(),
  durationSeconds: z.number().nonnegative(),
  fileFormat: z.string().default('wav'),
  sampleRate: z.number().int().positive().default(24000),
  totalChunks: z.number().int().positive(),
  waveform: z.array(z.number()).default([]),
  hasDisclosureClip: z.boolean().default(false),
  signedUrl: z.string().optional(),
});
export type ChapterAudioManifest = z.infer<typeof ChapterAudioManifestSchema>;

export const AudiobookManifestSchema = z.object({
  bookId: z.string(),
  title: z.string(),
  language: z.enum(['en', 'hi']),
  voiceGender: z.enum(['female', 'male']),
  summaryMode: z.boolean(),
  totalDurationSeconds: z.number().nonnegative(),
  totalChapters: z.number().int().positive(),
  disclosureIncluded: z.boolean().default(true),
  chapters: z.array(ChapterAudioManifestSchema),
  generatedAt: z.string(),
  totalCostUsd: z.number().nonnegative(),
});
export type AudiobookManifest = z.infer<typeof AudiobookManifestSchema>;

export const AudiobookJobStatusSchema = z.enum([
  'queued',
  'processing',
  'completed',
  'failed',
  'cancelled',
]);
export type AudiobookJobStatus = z.infer<typeof AudiobookJobStatusSchema>;

export const AudiobookJobSchema = z.object({
  jobId: z.string(),
  bookId: z.string(),
  userId: z.string(),
  title: z.string(),
  language: z.enum(['en', 'hi']),
  voiceGender: z.enum(['female', 'male']),
  summaryMode: z.boolean(),
  status: AudiobookJobStatusSchema,
  progressPercent: z.number().int().min(0).max(100).default(0),
  currentStep: z.string().default('queued'),
  totalChapters: z.number().int(),
  completedChapters: z.number().int().default(0),
  totalChunks: z.number().int().default(0),
  completedChunks: z.number().int().default(0),
  estimatedCostUsd: z.number().default(0),
  manifest: AudiobookManifestSchema.optional(),
  errorMessage: z.string().optional(),
  createdAt: z.string(),
  completedAt: z.string().optional(),
});
export type AudiobookJob = z.infer<typeof AudiobookJobSchema>;
