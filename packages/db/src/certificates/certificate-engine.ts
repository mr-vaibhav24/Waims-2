import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  randomUUID,
  sign as cryptoSign,
  verify as cryptoVerify,
  type KeyObject
} from 'node:crypto';
import {
  AppError,
  IssueCertificateRequestSchema,
  RevokeCertificateRequestSchema,
  type CertificateVerificationResult,
  type IssueCertificateRequest,
  type IssuedCertificateRecord,
  type OpenBadgesV3Credential,
  type RevokeCertificateRequest,
  type UserRole
} from '@waims/types';
import { defaultAuditStore, type InMemoryAuditStore } from '../audit';

export interface CertificateActor {
  id: string;
  role: UserRole;
}

const DISCLAIMER = 'Honorary recognition — not an academic degree' as const;
const DR_PREFIX_REGEX = /(^|\s)dr\.?(\s|$)/i;

let cachedDevKeyPair: { privateKey: KeyObject; publicKey: KeyObject } | null = null;

function getSigningKeys(): { privateKey: KeyObject; publicKey: KeyObject } {
  const privPem = process.env.WAIMS_CERT_ED25519_PRIVATE_KEY?.trim();
  const pubPem = process.env.WAIMS_CERT_ED25519_PUBLIC_KEY?.trim();

  if (privPem) {
    const privateKey = createPrivateKey(privPem);
    const publicKey = pubPem ? createPublicKey(pubPem) : createPublicKey(privateKey);
    return { privateKey, publicKey };
  }

  if (process.env.NODE_ENV === 'production') {
    throw new AppError(
      'WAIMS_CERT_ED25519_PRIVATE_KEY is required in production (server-side secret manager).',
      500,
      'CERT_SIGNING_KEY_NOT_CONFIGURED'
    );
  }

  if (!cachedDevKeyPair) {
    cachedDevKeyPair = generateKeyPairSync('ed25519');
  }
  return cachedDevKeyPair;
}

function canonicalizeUnsignedCredential(credential: Omit<OpenBadgesV3Credential, 'proof'>): string {
  const sortKeys = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(sortKeys);
    if (value && typeof value === 'object') {
      const obj = value as Record<string, unknown>;
      const sorted: Record<string, unknown> = {};
      for (const key of Object.keys(obj).sort()) {
        if (obj[key] !== undefined) {
          sorted[key] = sortKeys(obj[key]);
        }
      }
      return sorted;
    }
    return value;
  };
  return JSON.stringify(sortKeys(credential));
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function verifyOpenBadgesSignature(credential: OpenBadgesV3Credential): boolean {
  try {
    const { publicKey } = getSigningKeys();
    const { proof, ...unsigned } = credential;
    if (!proof?.proofValue) return false;
    const canonical = canonicalizeUnsignedCredential(unsigned);
    const sigBuf = Buffer.from(proof.proofValue, 'base64url');
    return cryptoVerify(null, Buffer.from(canonical, 'utf8'), publicKey, sigBuf);
  } catch {
    return false;
  }
}

export function renderPrintableCertificateHtml(record: IssuedCertificateRecord): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>WAIMS Verifiable Certificate — ${escapeHtml(record.certificateNumber)}</title>
</head>
<body>
  <article>
    <header>
      <h1>WAIMS Verifiable Recognition Certificate</h1>
      <p>Certificate #: ${escapeHtml(record.certificateNumber)} · Status: ${escapeHtml(record.status.toUpperCase())}</p>
    </header>
    <section>
      <h2>${escapeHtml(record.awardTitle)}</h2>
      <p>Presented to <strong>${escapeHtml(record.recipientName)}</strong></p>
      ${record.publicationTitle ? `<p>Publication: ${escapeHtml(record.publicationTitle)}</p>` : ''}
      ${record.qrateBand ? `<p>Qrate Band: ${escapeHtml(record.qrateBand)}${record.qrateScore !== undefined ? ` (${record.qrateScore}/100)` : ''}</p>` : ''}
      <p>Criteria: ${escapeHtml(record.criteriaNarrative)}</p>
      <p>Issued: ${escapeHtml(record.issuedAt)}</p>
    </section>
    <footer>
      <p><strong>Notice:</strong> ${escapeHtml(DISCLAIMER)}</p>
      <p>Verify authenticity via QR / URL: <code>${escapeHtml(record.verifyUrl)}</code></p>
      <p>Ed25519 Signature: <code>${escapeHtml(record.credential.proof.proofValue)}</code></p>
    </footer>
  </article>
</body>
</html>`;
}

function isCertIssuer(role: UserRole): boolean {
  return role === 'super_admin' || role === 'admin';
}

/**
 * Open Badges 3.0 / W3C Verifiable Credentials Engine with Ed25519 Signing (P5-T08).
 * Starts completely empty (no fabricated certificates).
 */
export class VerifiableCertificateEngine {
  private certificates: Map<string, IssuedCertificateRecord> = new Map();
  private counter = 0;
  private readonly auditStore: InMemoryAuditStore;

  constructor(auditStore: InMemoryAuditStore = defaultAuditStore) {
    this.auditStore = auditStore;
  }

  public reset(): void {
    this.certificates.clear();
    this.counter = 0;
  }

  public issueCertificate(
    actor: CertificateActor,
    rawInput: IssueCertificateRequest,
    meta?: { ipAddress?: string; nowMs?: number }
  ): IssuedCertificateRecord {
    if (!isCertIssuer(actor.role)) {
      throw new AppError('Only WAIMS admins can issue verifiable certificates.', 403, 'FORBIDDEN');
    }

    const parsed = IssueCertificateRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues.map((i) => i.message).join('; '), 400, 'VALIDATION_ERROR');
    }

    const input = parsed.data;
    if (DR_PREFIX_REGEX.test(input.awardTitle)) {
      throw new AppError(
        'Certificate titles must not include a "Dr." prefix (recognitions are not academic degrees).',
        400,
        'FORBIDDEN_TITLE_PREFIX'
      );
    }

    const { privateKey } = getSigningKeys();
    const id = randomUUID();
    this.counter += 1;
    const certificateNumber = `WAIMS-CERT-${String(this.counter).padStart(5, '0')}`;
    const nowIso = new Date(meta?.nowMs ?? Date.now()).toISOString();
    const appBase = (process.env.NEXT_PUBLIC_APP_URL || 'https://waims.org').replace(/\/$/, '');
    const verifyUrl = `${appBase}/verify/${id}`;

    const unsigned: Omit<OpenBadgesV3Credential, 'proof'> = {
      '@context': [
        'https://www.w3.org/ns/credentials/v2',
        'https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json'
      ],
      id: verifyUrl,
      type: ['VerifiableCredential', 'OpenBadgeCredential'],
      name: input.awardTitle,
      issuer: {
        id: `${appBase}/issuer/waims`,
        type: ['Profile'],
        name: 'WAIMS Academic Publishing',
        url: appBase
      },
      validFrom: nowIso,
      credentialSubject: {
        id: `urn:waims:user:${input.recipientUserId}`,
        type: ['AchievementSubject'],
        recipientName: input.recipientName,
        achievement: {
          id: `${appBase}/achievements/${input.kind}`,
          type: ['Achievement'],
          name: input.awardTitle,
          achievementType: input.kind,
          description: input.description,
          criteria: { narrative: input.criteriaNarrative },
          disclaimer: DISCLAIMER
        },
        publicationTitle: input.publicationTitle,
        qrateBand: input.qrateBand,
        qrateScore: input.qrateScore
      }
    };

    const canonical = canonicalizeUnsignedCredential(unsigned);
    const sig = cryptoSign(null, Buffer.from(canonical, 'utf8'), privateKey).toString('base64url');

    const credential: OpenBadgesV3Credential = {
      ...unsigned,
      proof: {
        type: 'DataIntegrityProof',
        cryptosuite: 'eddsa-jcs-2022',
        created: nowIso,
        verificationMethod: `${appBase}/issuer/waims#ed25519-key-1`,
        proofPurpose: 'assertionMethod',
        proofValue: sig
      }
    };

    const record: IssuedCertificateRecord = {
      id,
      certificateNumber,
      kind: input.kind,
      recipientUserId: input.recipientUserId,
      recipientName: input.recipientName,
      awardTitle: input.awardTitle,
      criteriaNarrative: input.criteriaNarrative,
      publicationTitle: input.publicationTitle,
      qrateBand: input.qrateBand,
      qrateScore: input.qrateScore,
      status: 'valid',
      issuedAt: nowIso,
      issuedBy: actor.id,
      revokedAt: null,
      revokedBy: null,
      revocationReason: null,
      verifyUrl,
      credential
    };

    this.certificates.set(id, record);

    this.auditStore.append({
      actorId: actor.id,
      action: 'certificate_issued',
      entityType: 'certificate',
      entityId: id,
      metadata: {
        certificateNumber,
        kind: input.kind,
        recipientUserId: input.recipientUserId
      },
      ipAddress: meta?.ipAddress
    });

    return structuredClone(record);
  }

  public revokeCertificate(
    actor: CertificateActor,
    certificateId: string,
    rawInput: RevokeCertificateRequest,
    meta?: { ipAddress?: string; nowMs?: number }
  ): IssuedCertificateRecord {
    if (!isCertIssuer(actor.role)) {
      throw new AppError('Only WAIMS admins can revoke certificates.', 403, 'FORBIDDEN');
    }

    const record = this.certificates.get(certificateId);
    if (!record) {
      throw new AppError(`Certificate '${certificateId}' not found.`, 404, 'CERTIFICATE_NOT_FOUND');
    }

    const parsed = RevokeCertificateRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues.map((i) => i.message).join('; '), 400, 'VALIDATION_ERROR');
    }

    const nowIso = new Date(meta?.nowMs ?? Date.now()).toISOString();
    record.status = 'revoked';
    record.revokedAt = nowIso;
    record.revokedBy = actor.id;
    record.revocationReason = parsed.data.reason;

    this.auditStore.append({
      actorId: actor.id,
      action: 'certificate_revoked',
      entityType: 'certificate',
      entityId: certificateId,
      metadata: {
        certificateNumber: record.certificateNumber,
        reason: parsed.data.reason
      },
      ipAddress: meta?.ipAddress
    });

    return structuredClone(record);
  }

  /**
   * Public verification of an issued certificate by ID (and optional caller-supplied VC JSON for tamper checks).
   */
  public verifyCertificate(
    certificateId: string,
    suppliedCredential?: OpenBadgesV3Credential
  ): CertificateVerificationResult {
    const record = this.certificates.get(certificateId);
    if (!record) {
      return {
        valid: false,
        status: 'not_found',
        certificateId,
        disclaimer: DISCLAIMER,
        signatureVerified: false
      };
    }

    const credentialToVerify = suppliedCredential ?? record.credential;
    const signatureVerified = verifyOpenBadgesSignature(credentialToVerify);

    if (!signatureVerified) {
      return {
        valid: false,
        status: 'tampered',
        certificateId,
        certificateNumber: record.certificateNumber,
        issuerName: record.credential.issuer.name,
        recipientName: record.recipientName,
        awardTitle: record.awardTitle,
        issuedAt: record.issuedAt,
        disclaimer: DISCLAIMER,
        signatureVerified: false
      };
    }

    if (record.status === 'revoked') {
      return {
        valid: false,
        status: 'revoked',
        certificateId,
        certificateNumber: record.certificateNumber,
        issuerName: record.credential.issuer.name,
        recipientName: record.recipientName,
        awardTitle: record.awardTitle,
        issuedAt: record.issuedAt,
        revokedAt: record.revokedAt,
        revocationReason: record.revocationReason,
        disclaimer: DISCLAIMER,
        signatureVerified: true
      };
    }

    return {
      valid: true,
      status: 'valid',
      certificateId,
      certificateNumber: record.certificateNumber,
      issuerName: record.credential.issuer.name,
      recipientName: record.recipientName,
      awardTitle: record.awardTitle,
      issuedAt: record.issuedAt,
      disclaimer: DISCLAIMER,
      signatureVerified: true
    };
  }

  public getCertificate(certificateId: string): IssuedCertificateRecord | null {
    const rec = this.certificates.get(certificateId);
    return rec ? structuredClone(rec) : null;
  }

  public listRevocations(): Array<{
    certificateId: string;
    certificateNumber: string;
    revokedAt: string;
    reason: string;
  }> {
    return Array.from(this.certificates.values())
      .filter((c) => c.status === 'revoked' && c.revokedAt)
      .map((c) => ({
        certificateId: c.id,
        certificateNumber: c.certificateNumber,
        revokedAt: c.revokedAt!,
        reason: c.revocationReason ?? 'Revoked'
      }));
  }
}

export const defaultCertificateEngine = new VerifiableCertificateEngine();
