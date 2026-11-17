import { z } from 'zod';

export const GrammarIssueTypeSchema = z.enum([
  'spelling',
  'grammar',
  'style',
  'typography',
  'agreement',
]);
export type GrammarIssueType = z.infer<typeof GrammarIssueTypeSchema>;

export const GrammarIssueSeveritySchema = z.enum(['error', 'warning', 'info']);
export type GrammarIssueSeverity = z.infer<typeof GrammarIssueSeveritySchema>;

export const GrammarIssueContextSchema = z.object({
  text: z.string(),
  offset: z.number().int().nonnegative(),
  length: z.number().int().positive(),
});
export type GrammarIssueContext = z.infer<typeof GrammarIssueContextSchema>;

export const GrammarIssueSchema = z.object({
  id: z.string(),
  message: z.string(),
  shortMessage: z.string().optional(),
  offset: z.number().int().nonnegative(),
  length: z.number().int().positive(),
  type: GrammarIssueTypeSchema,
  severity: GrammarIssueSeveritySchema,
  ruleId: z.string(),
  replacements: z.array(z.string()),
  context: GrammarIssueContextSchema,
  language: z.enum(['en', 'hi']),
});
export type GrammarIssue = z.infer<typeof GrammarIssueSchema>;

export const CheckTextRequestSchema = z.object({
  text: z.string().min(1, 'Text to check cannot be empty').max(20000, 'Check at most 20,000 characters at a time'),
  language: z.enum(['en', 'hi', 'auto']).default('auto'),
  includeAiSuggestions: z.boolean().default(false),
  ignoredWords: z.array(z.string().min(1).max(64)).max(500).default([]),
});

export const IgnoreWordRequestSchema = z.object({
  word: z.string().trim().min(1).max(64)
});
export type CheckTextRequest = z.input<typeof CheckTextRequestSchema>;

export const CheckTextResponseSchema = z.object({
  language: z.enum(['en', 'hi']),
  issues: z.array(GrammarIssueSchema),
  totalIssues: z.number().int().nonnegative(),
  checkedCharacters: z.number().int().nonnegative(),
  executionTimeMs: z.number().nonnegative(),
  engines: z.array(z.string()).optional(),
});
export type CheckTextResponse = z.infer<typeof CheckTextResponseSchema>;
