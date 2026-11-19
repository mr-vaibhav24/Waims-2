import crypto from 'node:crypto';
import {
  IssueAcceptanceCertificateSchema,
  RevokeAcceptanceCertificateSchema,
  type AcceptanceCertificateRecord,
  type AcceptanceWorkType,
  type IssueAcceptanceCertificateInput,
  type PublicAcceptanceVerification,
  type RevokeAcceptanceCertificateInput,
} from '@waims/types';
import { logAuditEvent } from '../audit';
import { defaultCertificateEngine } from '../certificates/certificate-engine';
import { NotificationService } from '../notifications';

export class AcceptanceCertificateError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'AcceptanceCertificateError';
    this.code = code;
    this.status = status;
  }
}

const CROCKFORD_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function workTypeCode(workType: AcceptanceWorkType): string {
  switch (workType) {
    case 'book':
    case 'team_book':
    case 'institutional_book':
      return 'BK';
    case 'chapter':
      return 'CH';
    case 'white_paper':
      return 'WP';
    case 'research_paper':
      return 'RP';
    default:
      return 'AR';
  }
}

/**
 * Generates a cryptographically random, non-guessable, non-enumerable registration number:
 * e.g. WAIMS-2026-BK-7K9M2PX4QR (50 bits of cryptographic entropy).
 */
export function generateAcceptanceRegNo(workType: AcceptanceWorkType, year = new Date().getUTCFullYear()): string {
  const bytes = crypto.randomBytes(10);
  let suffix = '';
  for (let i = 0; i < 10; i++) {
    suffix += CROCKFORD_ALPHABET[bytes[i] % CROCKFORD_ALPHABET.length];
  }
  return `WAIMS-${year}-${workTypeCode(workType)}-${suffix}`;
}

function escapePdfText(s: string): string {
  return s
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Renders a standards-compliant single-page landscape A4 %PDF-1.7 Acceptance Certificate.
 * Never prints ISBN unless assigned; never claims peer review unless `peerReviewed === true`.
 */
export function renderAcceptanceCertificatePdf(cert: AcceptanceCertificateRecord): Buffer {
  const authorLine = cert.authors.map((a) => a.name).join(', ');
  const reviewStatement = cert.peerReviewed
    ? 'Peer-reviewed and accepted for publication by WAIMS'
    : 'Editorially reviewed and accepted for publication by WAIMS';
  const lines: string[] = [
    'WAIMS 2.0 ACADEMIC PUBLISHING',
    'ACCEPTANCE ACKNOWLEDGEMENT CERTIFICATE',
    reviewStatement,
    `Title: ${cert.title}`,
    `Author(s): ${authorLine}`,
    `Work Type: ${cert.workType.replace(/_/g, ' ')}`,
    `Registration No.: ${cert.registrationNumber}`,
    `Approved By: ${cert.approvingRole}`,
    `Acceptance Date: ${cert.acceptedAt.slice(0, 10)}`,
  ];

  // Owner decision 2026-11-20: ISBN printed ONLY when assigned; DOI kept empty/omitted for now
  if (cert.isbn) {
    lines.push(`ISBN: ${cert.isbn}`);
  }
  if (cert.doi) {
    lines.push(`DOI: ${cert.doi}`);
  }
  lines.push(`Verify Online (QR): ${cert.verifyUrl}`);
  if (cert.status === 'revoked') {
    lines.push(`STATUS: REVOKED (${cert.revokedAt?.slice(0, 10) ?? ''})`);
  }

  const streamOps = [
    'BT',
    '/F1 18 Tf',
    '72 520 Td',
    `(${escapePdfText(lines[0])}) Tj`,
    '0 -28 Td',
    '/F1 14 Tf',
    `(${escapePdfText(lines[1])}) Tj`,
    '0 -26 Td',
    '/F1 11 Tf',
    ...lines.slice(2).flatMap((l) => [`(${escapePdfText(l)}) Tj`, '0 -20 Td']),
    'ET',
  ].join('\n');

  const objects: string[] = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    `5 0 obj << /Length ${Buffer.byteLength(streamOps, 'utf8')} >> stream\n${streamOps}\nendstream endobj`,
  ];

  let pdf = '%PDF-1.7\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

export function renderAcceptanceShareCards(cert: AcceptanceCertificateRecord): {
  linkedinSvg: string;
  instagramSvg: string;
  coverSealSvg: string;
} {
  const authorLine = escapeXml(cert.authors.map((a) => a.name).join(', '));
  const titleXml = escapeXml(cert.title);
  const regXml = escapeXml(cert.registrationNumber);
  const roleXml = escapeXml(cert.approvingRole);
  const isbnLine = cert.isbn ? `ISBN ${escapeXml(cert.isbn)}` : '';
  const statement = cert.peerReviewed
    ? 'Peer-Reviewed &amp; Accepted for Publication'
    : 'Editorially Accepted for Publication';

  const linkedinSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="627" viewBox="0 0 1200 627">
  <rect width="1200" height="627" fill="#faf7f2"/>
  <rect x="28" y="28" width="1144" height="571" fill="none" stroke="#182230" stroke-width="4"/>
  <text x="72" y="110" font-family="Georgia,serif" font-size="24" fill="#9a6f28">WAIMS ACCEPTANCE CERTIFICATE</text>
  <text x="72" y="160" font-family="Georgia,serif" font-size="20" fill="#182230">${statement}</text>
  <text x="72" y="255" font-family="Georgia,serif" font-size="40" font-weight="bold" fill="#182230">${titleXml}</text>
  <text x="72" y="325" font-family="sans-serif" font-size="24" fill="#475467">${authorLine}</text>
  <text x="72" y="455" font-family="monospace" font-size="22" fill="#182230">Reg. No. ${regXml}</text>
  <text x="72" y="495" font-family="sans-serif" font-size="18" fill="#475467">${roleXml} · ${cert.acceptedAt.slice(0, 10)}${isbnLine ? ` · ${isbnLine}` : ''}</text>
  <text x="72" y="545" font-family="monospace" font-size="16" fill="#667085">${escapeXml(cert.verifyUrl)}</text>
</svg>`;

  const instagramSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080">
  <rect width="1080" height="1080" fill="#faf7f2"/>
  <rect x="36" y="36" width="1008" height="1008" fill="none" stroke="#182230" stroke-width="5"/>
  <text x="540" y="180" text-anchor="middle" font-family="Georgia,serif" font-size="28" fill="#9a6f28">WAIMS ACCEPTANCE CERTIFICATE</text>
  <text x="540" y="240" text-anchor="middle" font-family="Georgia,serif" font-size="22" fill="#182230">${statement}</text>
  <text x="540" y="470" text-anchor="middle" font-family="Georgia,serif" font-size="44" font-weight="bold" fill="#182230">${titleXml}</text>
  <text x="540" y="555" text-anchor="middle" font-family="sans-serif" font-size="28" fill="#475467">${authorLine}</text>
  <text x="540" y="810" text-anchor="middle" font-family="monospace" font-size="24" fill="#182230">Reg. No. ${regXml}</text>
  <text x="540" y="860" text-anchor="middle" font-family="sans-serif" font-size="20" fill="#475467">${roleXml}${isbnLine ? ` · ${isbnLine}` : ''}</text>
</svg>`;

  const coverSealSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
  <circle cx="160" cy="160" r="148" fill="#182230" stroke="#c89d4c" stroke-width="6"/>
  <circle cx="160" cy="160" r="132" fill="none" stroke="#c89d4c" stroke-width="2" stroke-dasharray="4 4"/>
  <text x="160" y="128" text-anchor="middle" font-family="Georgia,serif" font-size="18" fill="#faf7f2">ACCEPTED BY WAIMS</text>
  <text x="160" y="168" text-anchor="middle" font-family="monospace" font-size="14" fill="#c89d4c">${regXml}</text>
  <text x="160" y="205" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#d0d5dd">${cert.acceptedAt.slice(0, 10)}</text>
</svg>`;

  return { linkedinSvg, instagramSvg, coverSealSvg };
}

export class AcceptanceCertificateStore {
  private readonly certsByRegNo = new Map<string, AcceptanceCertificateRecord>();
  private readonly regNoBySubmission = new Map<string, string>();

  public async issueOnApproval(
    input: IssueAcceptanceCertificateInput,
    issuer: { id: string; role: string }
  ): Promise<AcceptanceCertificateRecord> {
    const parsed = IssueAcceptanceCertificateSchema.parse(input);
    const existingReg = this.regNoBySubmission.get(parsed.submissionId);
    if (existingReg) {
      const existing = this.certsByRegNo.get(existingReg);
      if (existing && existing.status === 'active') {
        return existing;
      }
    }

    const now = new Date().toISOString();
    const acceptedAt = parsed.acceptedAt ?? now;
    const year = new Date(acceptedAt).getUTCFullYear();
    let regNo = generateAcceptanceRegNo(parsed.workType, year);
    while (this.certsByRegNo.has(regNo)) {
      regNo = generateAcceptanceRegNo(parsed.workType, year);
    }

    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') || 'https://waims.org';
    const verifyUrl = `${baseUrl}/verify/acceptance/${regNo}`;

    // Reuse P5-T08 Open Badges 3.0 signing engine for cryptographic credential proof
    let badgeCredentialId: string | null = null;
    try {
      const primaryAuthor = parsed.authors[0];
      const badge = defaultCertificateEngine.issueCertificate(
        { id: issuer.id, role: 'super_admin' },
        {
          kind: 'qrate_verified_card',
          recipientUserId: primaryAuthor.userId ?? crypto.randomUUID(),
          recipientName: primaryAuthor.name,
          awardTitle: `WAIMS Editorial Acceptance: ${parsed.title}`.slice(0, 120),
          description: `Acceptance acknowledgement certificate ${regNo} for "${parsed.title}"`,
          criteriaNarrative: `Acceptance registration ${regNo} approved by ${parsed.approvingRole}`,
          publicationTitle: parsed.title,
        }
      );
      badgeCredentialId = badge.id;
    } catch {
      badgeCredentialId = null;
    }

    const record: AcceptanceCertificateRecord = {
      id: crypto.randomUUID(),
      registrationNumber: regNo,
      submissionId: parsed.submissionId,
      publicationId: parsed.publicationId,
      title: parsed.title,
      workType: parsed.workType,
      authors: parsed.authors,
      approvingRole: parsed.approvingRole,
      peerReviewed: parsed.peerReviewed,
      isbn: parsed.isbn?.trim() || null,
      doi: parsed.doi?.trim() || null,
      acceptedAt,
      verifyUrl,
      qrPayload: verifyUrl,
      badgeCredentialId,
      status: 'active',
      revokedAt: null,
      revokedBy: null,
      revocationReason: null,
      issuedBy: issuer.id,
      issuedAt: now,
    };

    this.certsByRegNo.set(regNo, record);
    this.regNoBySubmission.set(parsed.submissionId, regNo);

    await logAuditEvent({
      userId: issuer.id,
      action: 'acceptance_certificate_issued',
      resourceType: 'acceptance_certificate',
      resourceId: regNo,
      details: {
        submissionId: record.submissionId,
        publicationId: record.publicationId,
        hasIsbn: Boolean(record.isbn),
        peerReviewed: record.peerReviewed,
      },
    });

    // Notify every author / contributor via email notification service
    for (const author of record.authors) {
      await NotificationService.notify({
        userId: author.userId ?? record.id,
        userEmail: author.email ?? `${author.userId ?? regNo.toLowerCase()}@waims.org`,
        userName: author.name,
        event: 'editorial.status_changed',
        category: 'editorial',
        title: `Acceptance Certificate Issued: ${record.registrationNumber}`,
        message: `Congratulations! "${record.title}" has been accepted. Registration No.: ${record.registrationNumber}. Verify at ${record.verifyUrl}`,
        actionUrl: `/studio/certificates`,
      });
    }

    return record;
  }

  public getBySubmissionId(submissionId: string): AcceptanceCertificateRecord | null {
    const regNo = this.regNoBySubmission.get(submissionId);
    if (!regNo) return null;
    return this.certsByRegNo.get(regNo) ?? null;
  }

  public verifyPublic(regNo: string): PublicAcceptanceVerification | null {
    const cert = this.certsByRegNo.get(regNo.trim().toUpperCase());
    if (!cert) return null;
    return {
      valid: cert.status === 'active',
      status: cert.status,
      registrationNumber: cert.registrationNumber,
      title: cert.title,
      workType: cert.workType,
      authorNames: cert.authors.map((a) => a.name),
      approvingRole: cert.approvingRole,
      peerReviewed: cert.peerReviewed,
      isbn: cert.isbn,
      doi: cert.doi,
      acceptedAt: cert.acceptedAt,
      revokedAt: cert.revokedAt,
      revocationReason: cert.revocationReason,
      verifyUrl: cert.verifyUrl,
    };
  }

  public getForActor(
    regNo: string,
    actor: { id: string; role: string }
  ): AcceptanceCertificateRecord | null {
    const cert = this.certsByRegNo.get(regNo.trim().toUpperCase());
    if (!cert) return null;
    const isStaff = actor.role === 'admin' || actor.role === 'super_admin';
    const isAuthor = cert.authors.some((a) => a.userId === actor.id);
    if (!isStaff && !isAuthor) return null;
    return cert;
  }

  public listForAuthor(actor: { id: string; role: string }): AcceptanceCertificateRecord[] {
    const isStaff = actor.role === 'admin' || actor.role === 'super_admin';
    return Array.from(this.certsByRegNo.values())
      .filter((c) => isStaff || c.authors.some((a) => a.userId === actor.id))
      .sort((a, b) => Date.parse(b.issuedAt) - Date.parse(a.issuedAt));
  }

  public async revoke(
    regNo: string,
    input: RevokeAcceptanceCertificateInput,
    adminActor: { id: string; role: string }
  ): Promise<AcceptanceCertificateRecord> {
    if (adminActor.role !== 'admin' && adminActor.role !== 'super_admin') {
      throw new AcceptanceCertificateError('FORBIDDEN', 'Only admins may revoke certificates', 403);
    }
    const parsed = RevokeAcceptanceCertificateSchema.parse(input);
    const key = regNo.trim().toUpperCase();
    const existing = this.certsByRegNo.get(key);
    if (!existing) {
      throw new AcceptanceCertificateError('NOT_FOUND', 'Acceptance certificate not found', 404);
    }

    const revoked: AcceptanceCertificateRecord = {
      ...existing,
      status: 'revoked',
      revokedAt: new Date().toISOString(),
      revokedBy: adminActor.id,
      revocationReason: parsed.reason,
    };
    this.certsByRegNo.set(key, revoked);

    await logAuditEvent({
      userId: adminActor.id,
      action: 'acceptance_certificate_revoked',
      resourceType: 'acceptance_certificate',
      resourceId: key,
      details: { reason: parsed.reason },
    });

    return revoked;
  }

  public updateIdentifiers(
    submissionIdOrRegNo: string,
    identifiers: { isbn?: string | null; doi?: string | null }
  ): AcceptanceCertificateRecord | null {
    const key = submissionIdOrRegNo.trim().toUpperCase();
    let regNo = this.regNoBySubmission.get(submissionIdOrRegNo.trim());
    if (!regNo) {
      regNo = this.certsByRegNo.has(key) ? key : undefined;
    }
    if (!regNo) return null;
    const cert = this.certsByRegNo.get(regNo);
    if (!cert) return null;

    if (identifiers.isbn !== undefined) cert.isbn = identifiers.isbn;
    if (identifiers.doi !== undefined) cert.doi = identifiers.doi;
    this.certsByRegNo.set(regNo, cert);
    return cert;
  }

  public clear(): void {
    this.certsByRegNo.clear();
    this.regNoBySubmission.clear();
  }
}

const g_acceptCerts = globalThis as unknown as {
  __waimsAcceptanceCertificateStore?: AcceptanceCertificateStore;
};
export const defaultAcceptanceCertificateStore: AcceptanceCertificateStore =
  (g_acceptCerts.__waimsAcceptanceCertificateStore ??= new AcceptanceCertificateStore());
