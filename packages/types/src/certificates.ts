import { z } from 'zod';

export const CertificateKindSchema = z.enum([
  'award_of_excellence',
  'lifetime_achievement',
  'fellow_of_waims',
  'distinguished_fellow',
  'qrate_verified_card'
]);
export type CertificateKind = z.infer<typeof CertificateKindSchema>;

export const CertificateStatusSchema = z.enum(['valid', 'revoked']);
export type CertificateStatus = z.infer<typeof CertificateStatusSchema>;

export interface OpenBadgesV3Credential {
  '@context': [
    'https://www.w3.org/ns/credentials/v2',
    'https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json'
  ];
  id: string;
  type: ['VerifiableCredential', 'OpenBadgeCredential'];
  name: string;
  issuer: {
    id: string;
    type: ['Profile'];
    name: string;
    url: string;
  };
  validFrom: string;
  credentialSubject: {
    id: string;
    type: ['AchievementSubject'];
    recipientName: string;
    achievement: {
      id: string;
      type: ['Achievement'];
      name: string;
      achievementType: CertificateKind;
      description: string;
      criteria: { narrative: string };
      disclaimer: 'Honorary recognition — not an academic degree';
    };
    publicationTitle?: string;
    qrateBand?: string;
    qrateScore?: number;
  };
  proof: {
    type: 'DataIntegrityProof';
    cryptosuite: 'eddsa-jcs-2022';
    created: string;
    verificationMethod: string;
    proofPurpose: 'assertionMethod';
    proofValue: string;
  };
}

export interface IssuedCertificateRecord {
  id: string;
  certificateNumber: string;
  kind: CertificateKind;
  recipientUserId: string;
  recipientName: string;
  awardTitle: string;
  criteriaNarrative: string;
  publicationTitle?: string;
  qrateBand?: string;
  qrateScore?: number;
  status: CertificateStatus;
  issuedAt: string;
  issuedBy: string;
  revokedAt: string | null;
  revokedBy: string | null;
  revocationReason: string | null;
  verifyUrl: string;
  credential: OpenBadgesV3Credential;
}

export interface CertificateVerificationResult {
  valid: boolean;
  status: 'valid' | 'revoked' | 'tampered' | 'not_found';
  certificateId: string;
  certificateNumber?: string;
  issuerName?: string;
  recipientName?: string;
  awardTitle?: string;
  issuedAt?: string;
  revokedAt?: string | null;
  revocationReason?: string | null;
  disclaimer: 'Honorary recognition — not an academic degree';
  signatureVerified: boolean;
}

export const IssueCertificateRequestSchema = z.object({
  kind: CertificateKindSchema,
  recipientUserId: z.string().trim().min(1),
  recipientName: z.string().trim().min(2).max(140),
  awardTitle: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(1500),
  criteriaNarrative: z.string().trim().min(15).max(3000),
  publicationTitle: z.string().trim().max(240).optional(),
  qrateBand: z.enum(['A+', 'A', 'B+', 'B', 'C', 'D']).optional(),
  qrateScore: z.number().min(0).max(100).optional()
});
export type IssueCertificateRequest = z.input<typeof IssueCertificateRequestSchema>;

export const RevokeCertificateRequestSchema = z.object({
  reason: z.string().trim().min(5).max(1000)
});
export type RevokeCertificateRequest = z.input<typeof RevokeCertificateRequestSchema>;
