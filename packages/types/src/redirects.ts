import { z } from 'zod';

export const RedirectCategorySchema = z.enum([
  'core',
  'services',
  'journals',
  'books',
  'authors',
  'events',
  'legal',
]);
export type RedirectCategory = z.infer<typeof RedirectCategorySchema>;

export const LegacyRedirectRuleSchema = z.object({
  legacyPath: z.string(),
  targetPath: z.string(),
  category: RedirectCategorySchema,
  isRegex: z.boolean().optional(),
  description: z.string().optional(),
});
export type LegacyRedirectRule = z.infer<typeof LegacyRedirectRuleSchema>;

export const RedirectEvaluationResultSchema = z.object({
  isRedirect: z.boolean(),
  statusCode: z.union([z.literal(301), z.literal(308)]),
  targetUrl: z.string().nullable(),
  matchedRule: z.string().nullable(),
});
export type RedirectEvaluationResult = z.infer<typeof RedirectEvaluationResultSchema>;

export const Legacy404TelemetrySchema = z.object({
  path: z.string(),
  referrer: z.string().nullable(),
  userAgent: z.string().nullable(),
  timestamp: z.string(),
  hits: z.number().int().positive().default(1),
});
export type Legacy404Telemetry = z.infer<typeof Legacy404TelemetrySchema>;
