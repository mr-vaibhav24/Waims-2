import { z } from 'zod';

export const AgreementLegalStatusSchema = z.enum([
  'placeholder_not_for_production',
  'legal_approved',
]);
export type AgreementLegalStatus = z.infer<typeof AgreementLegalStatusSchema>;

export const PublishNewAgreementSchema = z.object({
  version: z.string().trim().min(2).max(40),
  title: z.string().trim().min(4).max(200),
  plainSummary: z.array(z.string().trim().min(4).max(400)).min(1).max(12),
  bodyMarkdown: z.string().trim().min(50).max(100_000),
  legalStatus: AgreementLegalStatusSchema,
});
export type PublishNewAgreementInput = z.infer<typeof PublishNewAgreementSchema>;

export const AcceptPublishingAgreementSchema = z.object({
  agreementVersion: z.string().trim().min(1).max(40),
  accepted: z.literal(true),
  publicationId: z.string().trim().min(1).optional(),
});
export type AcceptPublishingAgreementInput = z.infer<typeof AcceptPublishingAgreementSchema>;

export const PublishingCheckoutSchema = z.object({
  planId: z.string().trim().min(1),
  publicationId: z.string().trim().min(1).optional(),
  paymentReference: z.string().trim().min(3).max(120).optional(),
  assignIsbnNow: z.string().trim().min(10).max(20).optional(),
});
export type PublishingCheckoutInput = z.infer<typeof PublishingCheckoutSchema>;

export const BreachCancellationSchema = z.object({
  reason: z.string().trim().min(5).max(1000),
  refundDisposition: z.enum([
    'no_refund_per_breach_clause',
    'partial_refund',
    'full_refund',
  ]),
});
export type BreachCancellationInput = z.infer<typeof BreachCancellationSchema>;

export interface PublishingAgreementVersion {
  version: string;
  title: string;
  plainSummary: string[];
  bodyMarkdown: string;
  sha256Checksum: string;
  legalStatus: AgreementLegalStatus;
  isNotForProduction: boolean;
  effectiveFrom: string;
  updatedBy: string;
}

export interface AgreementAcceptanceRecord {
  id: string;
  userId: string;
  userName: string;
  submissionId: string;
  publicationId: string;
  agreementVersion: string;
  agreementChecksum: string;
  acceptedAt: string;
  ipAddress: string | null;
  userAgent: string | null;
}

export interface PublishingOrderRecord {
  id: string;
  submissionId: string;
  publicationId: string;
  authorId: string;
  planId: string;
  planName: string;
  baseAmountInr: number;
  gstAmountInr: number;
  totalAmountInr: number;
  agreementAcceptanceId: string;
  agreementVersion: string;
  paymentReference: string;
  status: 'paid_ready_to_publish' | 'published' | 'cancelled_breach';
  isbnStatus: 'requested' | 'assigned' | 'revoked';
  isbn: string | null;
  isPubliclyVisible: boolean;
  paidAt: string;
  publishedAt: string | null;
  breachCancellation: {
    cancelledAt: string;
    cancelledBy: string;
    reason: string;
    refundDisposition: 'no_refund_per_breach_clause' | 'partial_refund' | 'full_refund';
  } | null;
}
