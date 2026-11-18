import { z } from 'zod';
import { RagCitationSchema } from './rag';

export const AssistantMessageRoleSchema = z.enum(['user', 'assistant', 'system']);
export type AssistantMessageRole = z.infer<typeof AssistantMessageRoleSchema>;

export const AssistantHandoffTypeSchema = z.enum([
  'consultation',
  'editorial_review',
  'custom_publishing',
  'unresolved_question',
  'none'
]);
export type AssistantHandoffType = z.infer<typeof AssistantHandoffTypeSchema>;

export const AssistantHandoffSchema = z.object({
  needed: z.boolean(),
  type: AssistantHandoffTypeSchema.default('none'),
  reason: z.string().optional(),
  actionLabel: z.string(),
  bookingUrl: z.string(),
});
export type AssistantHandoff = z.infer<typeof AssistantHandoffSchema>;

export const AskThisBookRequestSchema = z.object({
  query: z.string().optional(),
  bookId: z.string().optional(),
  audioInputBase64: z.string().optional(),
  audioFormat: z.enum(['wav', 'mp3', 'ogg', 'webm']).default('wav').optional(),
  language: z.enum(['en', 'hi', 'auto']).default('auto').optional(),
  includeVoiceOutput: z.boolean().default(false).optional(),
  isMember: z.boolean().default(false).optional(),
  conversationId: z.string().optional(),
});
export type AskThisBookRequest = z.infer<typeof AskThisBookRequestSchema>;

export const AskThisBookResponseSchema = z.object({
  answer: z.string(),
  citations: z.array(RagCitationSchema),
  citationsFormatted: z.array(z.string()),
  transcription: z.string().optional(),
  audioBase64: z.string().optional(),
  audioSummaryUrl: z.string().optional(),
  handoff: AssistantHandoffSchema.optional(),
  isFaq: z.boolean().default(false),
  refusedToInvent: z.boolean().default(false),
  processingTimeMs: z.number().nonnegative(),
  isMember: z.boolean().default(false),
});
export type AskThisBookResponse = z.infer<typeof AskThisBookResponseSchema>;

