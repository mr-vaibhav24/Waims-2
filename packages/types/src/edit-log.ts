import { z } from 'zod';

export const EditSuggestionKindSchema = z.enum(['insert', 'delete', 'replace']);
export type EditSuggestionKind = z.infer<typeof EditSuggestionKindSchema>;

export const EditSuggestionStatusSchema = z.enum(['pending', 'accepted', 'rejected']);
export type EditSuggestionStatus = z.infer<typeof EditSuggestionStatusSchema>;

export const EditSuggestionStageSchema = z.enum([
  'junior_review',
  'senior_review',
  'author_counter',
]);
export type EditSuggestionStage = z.infer<typeof EditSuggestionStageSchema>;

export const CreateEditSuggestionSchema = z.object({
  documentId: z.string().min(1),
  authorId: z.string().min(1).optional(),
  assignedEditorIds: z.array(z.string().min(1)).optional(),
  stage: EditSuggestionStageSchema.default('junior_review'),
  kind: EditSuggestionKindSchema,
  rangeStart: z.number().int().min(0),
  rangeEnd: z.number().int().min(0),
  originalText: z.string().max(20_000).default(''),
  suggestedHtml: z.string().max(40_000).default(''),
  reason: z.string().trim().max(1000).optional(),
});
export type CreateEditSuggestionInput = z.input<typeof CreateEditSuggestionSchema>;

export const DecideSuggestionSchema = z.object({
  decision: z.enum(['accept', 'reject']),
  note: z.string().trim().max(1000).optional(),
});
export type DecideSuggestionInput = z.infer<typeof DecideSuggestionSchema>;

export const BulkDecideSuggestionsSchema = z.object({
  decision: z.enum(['accept', 'reject']),
  suggestionIds: z.array(z.string().min(1)).optional(),
  note: z.string().trim().max(1000).optional(),
});
export type BulkDecideSuggestionsInput = z.infer<typeof BulkDecideSuggestionsSchema>;

export const AddTrailEntrySchema = z.object({
  type: z.enum(['comment', 'counter_suggestion']),
  bodyHtml: z.string().trim().min(1).max(20_000),
  suggestionId: z.string().min(1).optional(),
  stage: EditSuggestionStageSchema.optional(),
});
export type AddTrailEntryInput = z.infer<typeof AddTrailEntrySchema>;

export interface EditSuggestionRecord {
  id: string;
  ticketId: string;
  documentId: string;
  suggestedBy: string;
  suggestedByName: string;
  stage: EditSuggestionStage;
  kind: EditSuggestionKind;
  rangeStart: number;
  rangeEnd: number;
  originalText: string;
  suggestedHtml: string;
  suggestedText: string;
  reason: string | null;
  status: EditSuggestionStatus;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  resultingVersion: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface TicketTrailEntry {
  id: string;
  ticketId: string;
  type: 'comment' | 'suggestion' | 'decision' | 'counter_suggestion';
  actorId: string;
  actorName: string;
  actorRole: string;
  stage: EditSuggestionStage | null;
  bodyHtml: string;
  bodyText: string;
  suggestionId: string | null;
  createdAt: string;
}
