import { z } from 'zod';

export const ConsentPurposeSchema = z.enum([
  'academic_publishing',
  'ai_features',
  'newsletters_updates',
  'analytics_telemetry',
  'third_party_distribution',
  'voice_biometrics',
]);
export type ConsentPurpose = z.infer<typeof ConsentPurposeSchema>;

export const ConsentRecordSchema = z.object({
  id: z.string(),
  userId: z.string(),
  purpose: ConsentPurposeSchema,
  consented: z.boolean(),
  timestamp: z.string(),
  ipAddressHash: z.string(),
  noticeVersion: z.string().default('v1.0-2026'),
  parentalConsent: z.boolean().default(false),
  withdrawnAt: z.string().nullable().default(null),
});
export type ConsentRecord = z.infer<typeof ConsentRecordSchema>;

export const DataPrincipalRightTypeSchema = z.enum([
  'access',      // Right to access summary of personal data
  'correction',  // Right to correction and updating
  'erasure',     // Right to erasure / be forgotten
  'grievance',   // Right of grievance redressal
]);
export type DataPrincipalRightType = z.infer<typeof DataPrincipalRightTypeSchema>;

export const DataPrincipalRequestStatusSchema = z.enum([
  'pending',
  'in_progress',
  'fulfilled',
  'rejected',
]);
export type DataPrincipalRequestStatus = z.infer<typeof DataPrincipalRequestStatusSchema>;

export const DataPrincipalRequestSchema = z.object({
  id: z.string(),
  userId: z.string(),
  userEmail: z.string().email(),
  rightType: DataPrincipalRightTypeSchema,
  status: DataPrincipalRequestStatusSchema.default('pending'),
  details: z.string(),
  submittedAt: z.string(),
  fulfilledAt: z.string().nullable().default(null),
  exportPayload: z.record(z.any()).nullable().default(null),
  auditTombstone: z.string().nullable().default(null),
  rejectionReason: z.string().optional(),
});
export type DataPrincipalRequest = z.infer<typeof DataPrincipalRequestSchema>;

export const DataBreachSeveritySchema = z.enum([
  'low',
  'medium',
  'high',
  'critical',
]);
export type DataBreachSeverity = z.infer<typeof DataBreachSeveritySchema>;

export const DataBreachReportSchema = z.object({
  incidentId: z.string(),
  detectedAt: z.string(),
  reportedAt: z.string(),
  severity: DataBreachSeveritySchema,
  affectedPrincipalsCount: z.number().int().nonnegative(),
  dataCategories: z.array(z.string()),
  containmentAction: z.string(),
  remedialMeasures: z.string(),
  dpbiNotified: z.boolean().default(false),
  certInNotified: z.boolean().default(false),
  usersNotified: z.boolean().default(false),
  dpoSignOff: z.string(),
});
export type DataBreachReport = z.infer<typeof DataBreachReportSchema>;

export const RetentionPolicySchema = z.object({
  policyId: z.string(),
  entityName: z.string(),
  retentionDays: z.number().int().positive(),
  action: z.enum(['anonymize', 'purge']),
  lastRunAt: z.string(),
  recordsPurgedCount: z.number().int().nonnegative(),
});
export type RetentionPolicy = z.infer<typeof RetentionPolicySchema>;

