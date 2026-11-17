import { z } from 'zod';

export const QrateDimensionKeySchema = z.enum([
  'research_depth',
  'innovation',
  'social_benefit',
  'un_sdg_alignment',
  'green_environment',
  'energy_lens',
  'governance_academic',
  'contributor_credibility',
]);

export type QrateDimensionKey = z.infer<typeof QrateDimensionKeySchema>;

export const QrateGradeBandSchema = z.enum([
  'A+++', // 95 - 100
  'A++',  // 90 - 94.9
  'A+',   // 85 - 89.9
  'A',    // 80 - 84.9
  'B+++', // 75 - 79.9
  'B++',  // 70 - 74.9
  'B',    // 60 - 69.9
  'REVISE', // < 60
]);

export type QrateGradeBand = z.infer<typeof QrateGradeBandSchema>;

export const DimensionConfigSchema = z.object({
  key: QrateDimensionKeySchema,
  name: z.string(),
  description: z.string(),
  defaultWeight: z.number().min(0).max(100),
  isLens: z.boolean().default(false), // lenses can be marked N/A
  sdgGoals: z.array(z.number()).optional(), // UN SDG 1-17
});

export type DimensionConfig = z.infer<typeof DimensionConfigSchema>;

export const DimensionScoreSchema = z.object({
  dimension: QrateDimensionKeySchema,
  score: z.number().min(0).max(100), // raw score 0-100
  isNa: z.boolean().default(false),
  effectiveWeight: z.number().min(0).max(100),
  evidenceQuotes: z.array(z.string()).default([]),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  assessorNotes: z.string().optional(),
  assessorOverrideScore: z.number().min(0).max(100).optional(),
});

export type DimensionScore = z.infer<typeof DimensionScoreSchema>;

export const QrateCardDataSchema = z.object({
  assessmentId: z.string().uuid(),
  bookId: z.string(),
  bookTitle: z.string(),
  authorId: z.string().optional(),
  overallScore: z.number().min(0).max(100),
  gradeBand: QrateGradeBandSchema,
  qualityScore: z.number().min(0).max(100), // excluding contributor credibility
  credibilityScore: z.number().min(0).max(100).optional(), // separate dimension
  dimensions: z.array(DimensionScoreSchema),
  unSdgAlignments: z.array(z.object({
    goalNumber: z.number().int().min(1).max(17),
    goalName: z.string(),
    description: z.string(),
  })),
  summaryStatement: z.string(),
  keyStrengths: z.array(z.string()),
  actionableSuggestions: z.array(z.string()),
  status: z.enum(['ai_draft', 'under_review', 'confirmed', 'appealed', 'finalized']),
  assessorId: z.string().optional(),
  assessorName: z.string().optional(),
  confirmedAt: z.string().optional(),
  isPaymentDecoupled: z.literal(true).default(true), // hard guarantee
});

export type QrateCardData = z.infer<typeof QrateCardDataSchema>;

export const AuthorRollingScoreSchema = z.object({
  authorId: z.string(),
  authorName: z.string(),
  totalPublications: z.number().int().nonnegative(),
  averageQrateScore: z.number().min(0).max(100),
  rollingGradeBand: QrateGradeBandSchema,
  topSdgs: z.array(z.number()),
  lastUpdated: z.string(),
});

export type AuthorRollingScore = z.infer<typeof AuthorRollingScoreSchema>;

export const QrateAppealRequestSchema = z.object({
  assessmentId: z.string().uuid(),
  bookId: z.string(),
  authorId: z.string().optional(),
  disputedDimensions: z.array(QrateDimensionKeySchema),
  appealJustification: z.string().min(50),
  counterEvidence: z.array(z.string()).default([]),
});

export type QrateAppealRequest = z.infer<typeof QrateAppealRequestSchema>;
