import { describe, it, expect, beforeEach } from 'vitest';
import {
  VerifiableCertificateEngine,
  renderPrintableCertificateHtml,
  verifyOpenBadgesSignature,
  type CertificateActor
} from './certificate-engine';
import { InMemoryAuditStore } from '../audit';

const SUPER_ADMIN: CertificateActor = { id: 'sa-1', role: 'super_admin' };
const AUTHOR: CertificateActor = { id: 'author-1', role: 'author' };

describe('P5-T08 Verifiable Certificates (Open Badges 3.0 + Ed25519)', () => {
  let auditStore: InMemoryAuditStore;
  let engine: VerifiableCertificateEngine;

  beforeEach(() => {
    auditStore = new InMemoryAuditStore();
    engine = new VerifiableCertificateEngine(auditStore);
  });

  it('rejects non-admin issuance and blocks "Dr." prefix in titles', () => {
    expect(() =>
      engine.issueCertificate(AUTHOR, {
        kind: 'fellow_of_waims',
        recipientUserId: 'author-1',
        recipientName: 'Author One',
        awardTitle: 'Fellow of WAIMS',
        description: 'Peer-reviewed fellowship recognition.',
        criteriaNarrative: 'Awarded by independent named jury based on Qrate >= 85.'
      })
    ).toThrow(/Only WAIMS admins/i);

    expect(() =>
      engine.issueCertificate(SUPER_ADMIN, {
        kind: 'fellow_of_waims',
        recipientUserId: 'author-1',
        recipientName: 'Author One',
        awardTitle: 'Dr. Honorary Fellow',
        description: 'Peer-reviewed fellowship recognition.',
        criteriaNarrative: 'Awarded by independent named jury based on Qrate >= 85.'
      })
    ).toThrow(/Dr\./i);
  });

  it('signs Open Badges 3.0 credential with Ed25519, detects tampering, supports revocation, and escapes printable HTML', () => {
    const cert = engine.issueCertificate(SUPER_ADMIN, {
      kind: 'award_of_excellence',
      recipientUserId: 'author-42',
      recipientName: 'Siddharth Rao <script>alert(1)</script>',
      awardTitle: 'WAIMS Award of Excellence 2026',
      description: 'Recognizes outstanding peer-reviewed academic publishing.',
      criteriaNarrative: 'Selected by named jury from Qrate A+ publications.',
      publicationTitle: 'Resilient Distributed Databases',
      qrateBand: 'A+',
      qrateScore: 94
    });

    expect(cert.credential.type).toEqual(['VerifiableCredential', 'OpenBadgeCredential']);
    expect(cert.credential.proof.cryptosuite).toBe('eddsa-jcs-2022');
    expect(cert.credential.credentialSubject.achievement.disclaimer).toMatch(/not an academic degree/i);

    // Valid verification
    const ok = engine.verifyCertificate(cert.id);
    expect(ok.valid).toBe(true);
    expect(ok.status).toBe('valid');
    expect(ok.signatureVerified).toBe(true);
    expect(verifyOpenBadgesSignature(cert.credential)).toBe(true);

    // Tampered credential fails cryptographic verification
    const tampered = structuredClone(cert.credential);
    tampered.credentialSubject.recipientName = 'Impostor Name';
    expect(verifyOpenBadgesSignature(tampered)).toBe(false);
    const tamperedCheck = engine.verifyCertificate(cert.id, tampered);
    expect(tamperedCheck.valid).toBe(false);
    expect(tamperedCheck.status).toBe('tampered');

    // Printable HTML escapes XSS and carries mandatory disclaimer + verify URL
    const html = renderPrintableCertificateHtml(cert);
    expect(html).not.toContain('<script>');
    expect(html).toContain('Honorary recognition — not an academic degree');
    expect(html).toContain(cert.verifyUrl);

    // Revocation immediately invalidates verification
    engine.revokeCertificate(SUPER_ADMIN, cert.id, {
      reason: 'Retracted publication following ethics review'
    });
    const revokedCheck = engine.verifyCertificate(cert.id);
    expect(revokedCheck.valid).toBe(false);
    expect(revokedCheck.status).toBe('revoked');
    expect(revokedCheck.revocationReason).toContain('Retracted publication');
    expect(engine.listRevocations()).toHaveLength(1);

    expect(auditStore.query({ action: 'certificate_issued' })).toHaveLength(1);
    expect(auditStore.query({ action: 'certificate_revoked' })).toHaveLength(1);
  });
});
