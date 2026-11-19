import { describe, it, expect, beforeEach } from 'vitest';
import { defaultPublishingAgreementStore } from './engine';

describe('P2-T29 Publishing Agreement & Pay-After-Approval Engine', () => {
  beforeEach(() => {
    defaultPublishingAgreementStore.clear();
  });

  it('flags default placeholder NOT FOR PRODUCTION, refuses checkout for unapproved work, and enforces approve -> accept -> pay -> publish -> breach cancel', async () => {
    const active = defaultPublishingAgreementStore.getActiveAgreement();
    expect(active.isNotForProduction).toBe(true);
    expect(active.legalStatus).toBe('placeholder_not_for_production');

    // Unapproved submission: plans locked & checkout refused with 409 APPROVAL_REQUIRED
    defaultPublishingAgreementStore.registerSubmissionContext({
      submissionId: 'sub-unapproved',
      publicationId: 'pub-unapproved',
      authorId: 'author-1',
      title: 'Draft Work',
      approved: false,
    });
    const unapprovedStatus = defaultPublishingAgreementStore.getPublishStatus('sub-unapproved', {
      id: 'author-1',
      role: 'author',
    });
    expect(unapprovedStatus.plansUnlocked).toBe(false);
    expect(unapprovedStatus.availablePlans).toHaveLength(0);

    await expect(
      defaultPublishingAgreementStore.completeCheckoutAndPublish(
        'sub-unapproved',
        { planId: 'student_author' },
        { id: 'author-1', name: 'Author One', role: 'author' }
      )
    ).rejects.toMatchObject({ code: 'APPROVAL_REQUIRED', status: 409 });

    // Approved submission: plans unlocked, but checkout refused until agreement accepted
    defaultPublishingAgreementStore.registerSubmissionContext({
      submissionId: 'sub-approved',
      publicationId: 'pub-approved',
      authorId: 'author-1',
      title: 'Approved Monograph',
      approved: true,
    });

    await expect(
      defaultPublishingAgreementStore.completeCheckoutAndPublish(
        'sub-approved',
        { planId: 'student_author' },
        { id: 'author-1', name: 'Author One', role: 'author' }
      )
    ).rejects.toMatchObject({ code: 'AGREEMENT_REQUIRED', status: 409 });

    // Author accepts agreement -> immutable record -> checkout succeeds -> published + ISBN requested
    const acceptance = await defaultPublishingAgreementStore.acceptAgreement(
      'sub-approved',
      { agreementVersion: active.version, accepted: true },
      { id: 'author-1', name: 'Author One', role: 'author', ipAddress: '10.0.0.1' }
    );
    expect(acceptance.agreementChecksum).toBe(active.sha256Checksum);

    const order = await defaultPublishingAgreementStore.completeCheckoutAndPublish(
      'sub-approved',
      { planId: 'student_author' },
      { id: 'author-1', name: 'Author One', role: 'author' }
    );
    expect(order.status).toBe('published');
    expect(order.isPubliclyVisible).toBe(true);
    expect(order.isbnStatus).toBe('requested');
    expect(order.totalAmountInr).toBe(999 + Math.round(999 * 0.18));

    // Admin cancels on originality breach -> hidden & audited
    const cancelled = await defaultPublishingAgreementStore.cancelForOriginalityBreach(
      'sub-approved',
      {
        reason: 'Verified prior ISBN publication elsewhere',
        refundDisposition: 'no_refund_per_breach_clause',
      },
      { id: 'admin-1', role: 'admin' }
    );
    expect(cancelled.status).toBe('cancelled_breach');
    expect(cancelled.isPubliclyVisible).toBe(false);
    expect(cancelled.isbnStatus).toBe('revoked');
  });
});
