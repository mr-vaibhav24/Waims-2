import { describe, it, expect, beforeEach } from 'vitest';
import { defaultNotificationStore } from '../notifications';
import {
  defaultAcceptanceCertificateStore,
  renderAcceptanceCertificatePdf,
  renderAcceptanceShareCards,
} from './engine';

describe('P2-T24 Acceptance Certificate Engine', () => {
  beforeEach(() => {
    defaultAcceptanceCertificateStore.clear();
  });

  it('generates non-guessable reg. no., omits unassigned ISBN/DOI, emails authors, renders PDF & share cards, verifies without PII, and supports revocation', async () => {
    const cert = await defaultAcceptanceCertificateStore.issueOnApproval(
      {
        submissionId: 'sub-cert-1',
        publicationId: 'pub-cert-1',
        title: 'Water Conservation in Arid India',
        workType: 'book',
        authors: [
          { userId: 'author-1', name: 'Meera Joshi', email: 'meera@example.test' },
          { userId: 'author-2', name: 'Vikram Rao', email: 'vikram@example.test' },
        ],
        approvingRole: 'Senior Editor, WAIMS',
        peerReviewed: false,
      },
      { id: 'senior-1', role: 'senior_editor' }
    );

    expect(cert.registrationNumber).toMatch(/^WAIMS-\d{4}-BK-[2-9A-HJ-NP-Z]{10}$/);
    expect(cert.isbn).toBeNull();
    expect(cert.doi).toBeNull();

    // PDF valid %PDF-1.7 and does NOT print ISBN when unassigned, nor claim peer review
    const pdfBuf = renderAcceptanceCertificatePdf(cert);
    const pdfStr = pdfBuf.toString('utf8');
    expect(pdfStr.startsWith('%PDF-1.7')).toBe(true);
    expect(pdfStr).toContain(cert.registrationNumber);
    expect(pdfStr).not.toContain('ISBN:');
    expect(pdfStr).not.toContain('Peer-reviewed');

    // Share cards & cover seal SVG
    const cards = renderAcceptanceShareCards(cert);
    expect(cards.linkedinSvg).toContain('width="1200" height="627"');
    expect(cards.instagramSvg).toContain('width="1080" height="1080"');
    expect(cards.coverSealSvg).toContain(cert.registrationNumber);

    // Every author notified
    expect(
      defaultNotificationStore.getNotifications('author-1').some((n) => n.title.includes(cert.registrationNumber))
    ).toBe(true);
    expect(
      defaultNotificationStore.getNotifications('author-2').some((n) => n.title.includes(cert.registrationNumber))
    ).toBe(true);

    // Public verification contains zero email/userId PII
    const pub = defaultAcceptanceCertificateStore.verifyPublic(cert.registrationNumber);
    expect(pub?.valid).toBe(true);
    expect(pub?.authorNames).toEqual(['Meera Joshi', 'Vikram Rao']);
    expect(JSON.stringify(pub)).not.toContain('meera@example.test');

    // Revocation marks verify invalid
    await defaultAcceptanceCertificateStore.revoke(
      cert.registrationNumber,
      { reason: 'Originality breach confirmed' },
      { id: 'admin-1', role: 'admin' }
    );
    const pubRevoked = defaultAcceptanceCertificateStore.verifyPublic(cert.registrationNumber);
    expect(pubRevoked?.valid).toBe(false);
    expect(pubRevoked?.status).toBe('revoked');
  });
});
