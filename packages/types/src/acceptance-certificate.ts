import { z } from 'zod';

export const AcceptanceWorkTypeSchema = z.enum([
  'book',
  'team_book',
  'institutional_book',
  'article',
  'research_paper',
  'white_paper',
  'chapter',
]);
export type AcceptanceWorkType = z.infer<typeof AcceptanceWorkTypeSchema>;

export const CertificateAuthorSchema = z.object({
  userId: z.string().min(1).optional(),
  name: z.string().trim().min(2).max(160),
  email: z.string().trim().email().optional(),
});
export type CertificateAuthor = z.infer<typeof CertificateAuthorSchema>;

export const IssueAcceptanceCertificateSchema = z.object({
  submissionId: z.string().min(1),
  publicationId: z.string().min(1),
  title: z.string().trim().min(2).max(240),
  workType: AcceptanceWorkTypeSchema,
  authors: z.array(CertificateAuthorSchema).min(1).max(50),
  approvingRole: z.string().trim().min(2).max(120).default('Senior Editor, WAIMS'),
  peerReviewed: z.boolean().default(false),
  isbn: z.string().trim().min(10).max(20).nullable().optional(),
  doi: z.string().trim().max(120).nullable().optional(),
  acceptedAt: z.string().datetime({ offset: true }).optional(),
});
export type IssueAcceptanceCertificateInput = z.input<typeof IssueAcceptanceCertificateSchema>;

export const RevokeAcceptanceCertificateSchema = z.object({
  reason: z.string().trim().min(5).max(1000),
});
export type RevokeAcceptanceCertificateInput = z.infer<typeof RevokeAcceptanceCertificateSchema>;

export interface AcceptanceCertificateRecord {
  id: string;
  registrationNumber: string;
  submissionId: string;
  publicationId: string;
  title: string;
  workType: AcceptanceWorkType;
  authors: CertificateAuthor[];
  approvingRole: string;
  peerReviewed: boolean;
  isbn: string | null;
  doi: string | null;
  acceptedAt: string;
  verifyUrl: string;
  qrPayload: string;
  badgeCredentialId: string | null;
  status: 'active' | 'revoked';
  revokedAt: string | null;
  revokedBy: string | null;
  revocationReason: string | null;
  issuedBy: string;
  issuedAt: string;
}

/** Public verification projection — strictly zero PII (no emails or internal userIds). */
export interface PublicAcceptanceVerification {
  valid: boolean;
  status: 'active' | 'revoked';
  registrationNumber: string;
  title: string;
  workType: AcceptanceWorkType;
  authorNames: string[];
  approvingRole: string;
  peerReviewed: boolean;
  isbn: string | null;
  doi: string | null;
  acceptedAt: string;
  revokedAt: string | null;
  revocationReason: string | null;
  verifyUrl: string;
}
