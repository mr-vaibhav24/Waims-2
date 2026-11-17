import { z } from 'zod';

export const ProvenanceOriginSchema = z.enum([
  'human',
  'ai_generated',
  'ai_edited_human',
]);
export type ProvenanceOrigin = z.infer<typeof ProvenanceOriginSchema>;

export const ProvenanceSpanSchema = z.object({
  id: z.string(),
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
  origin: ProvenanceOriginSchema,
  promptId: z.string().optional(),
  model: z.string().optional(),
  timestamp: z.string(),
});
export type ProvenanceSpan = z.infer<typeof ProvenanceSpanSchema>;

export const ProvenanceMetricsSchema = z.object({
  totalChars: z.number().int().nonnegative(),
  humanChars: z.number().int().nonnegative(),
  aiChars: z.number().int().nonnegative(),
  aiEditedChars: z.number().int().nonnegative(),
  aiPercentage: z.number().min(0).max(100),
  disclosureStatement: z.string(),
});
export type ProvenanceMetrics = z.infer<typeof ProvenanceMetricsSchema>;

export const ProvenanceDocumentSchema = z.object({
  id: z.string(),
  documentId: z.string(),
  fullText: z.string(),
  spans: z.array(ProvenanceSpanSchema),
  metrics: ProvenanceMetricsSchema,
  lastUpdated: z.string(),
});
export type ProvenanceDocument = z.infer<typeof ProvenanceDocumentSchema>;

export const AIWritingActionSchema = z.enum([
  'improve',
  'rephrase',
  'shorten',
  'expand',
  'fix_grammar',
  'raw_to_draft',
]);
export type AIWritingAction = z.infer<typeof AIWritingActionSchema>;

export const AIWritingToneSchema = z.enum([
  'academic',
  'concise',
  'engaging',
  'critical',
]);
export type AIWritingTone = z.infer<typeof AIWritingToneSchema>;

export const AIWritingSuggestionSchema = z.object({
  id: z.string(),
  variantIndex: z.number().int().nonnegative(),
  text: z.string(),
  wordCountDelta: z.number().int(),
  summary: z.string().optional(),
});
export type AIWritingSuggestion = z.infer<typeof AIWritingSuggestionSchema>;

export const AIWritingRequestSchema = z.object({
  documentId: z.string(),
  action: AIWritingActionSchema,
  selectedText: z.string().min(1, 'Selected text cannot be empty'),
  contextBefore: z.string().optional(),
  contextAfter: z.string().optional(),
  tone: AIWritingToneSchema.default('academic'),
  variantsCount: z.number().int().min(1).max(5).default(3),
});
export type AIWritingRequest = z.infer<typeof AIWritingRequestSchema>;

export const AIWritingResponseSchema = z.object({
  action: AIWritingActionSchema,
  suggestions: z.array(AIWritingSuggestionSchema),
  model: z.string(),
  tokensUsed: z.number().int().nonnegative(),
});
export type AIWritingResponse = z.infer<typeof AIWritingResponseSchema>;

export const ApplySuggestionRequestSchema = z.object({
  documentId: z.string(),
  startOffset: z.number().int().nonnegative(),
  endOffset: z.number().int().nonnegative(),
  replacementText: z.string(),
  origin: ProvenanceOriginSchema,
  model: z.string().optional(),
  promptId: z.string().optional(),
});
export type ApplySuggestionRequest = z.infer<typeof ApplySuggestionRequestSchema>;
