import { describe, it, expect, beforeEach } from 'vitest';
import {
  READER_MEMBERSHIP_PLANS,
  getMembershipPlan,
  defaultMembershipService,
  defaultPaywallService,
  defaultWatermarkService,
} from './index';

describe('P3-T06 Membership & Paywall', () => {
  beforeEach(() => {
    defaultMembershipService.reset();
    defaultPaywallService.reset();
  });

  describe('P3-T06-S1: Membership Plans & Subscription Lifecycle', () => {
    it('retrieves monthly and yearly plans with correct INR/USD pricing and SAC codes', () => {
      expect(READER_MEMBERSHIP_PLANS.length).toBeGreaterThanOrEqual(2);

      const monthly = getMembershipPlan('reader_monthly');
      expect(monthly).toBeDefined();
      expect(monthly?.interval).toBe('monthly');
      expect(monthly?.priceInr).toBe(299);
      expect(monthly?.priceUsd).toBe(4.99);
      expect(monthly?.sacCode).toBe('998431');

      const yearly = getMembershipPlan('reader_yearly');
      expect(yearly).toBeDefined();
      expect(yearly?.interval).toBe('yearly');
      expect(yearly?.priceInr).toBe(2499);
      expect(yearly?.priceUsd).toBe(39.99);
    });

    it('creates active subscription with initial invoice and calculates period end', () => {
      const sub = defaultMembershipService.createSubscription({
        userId: 'user-scholar-1',
        planId: 'reader_monthly',
        currency: 'INR',
        paymentProvider: 'razorpay',
      });

      expect(sub.id).toBeDefined();
      expect(sub.status).toBe('active');
      expect(sub.userId).toBe('user-scholar-1');
      expect(sub.invoices.length).toBe(1);
      expect(sub.invoices[0].status).toBe('paid');
      expect(sub.invoices[0].amount).toBe(299);

      const activeSub = defaultMembershipService.getUserActiveSubscription('user-scholar-1');
      expect(activeSub).toBeDefined();
      expect(activeSub?.id).toBe(sub.id);
    });

    it('processes successful renewal by extending subscription period and adding invoice', () => {
      const sub = defaultMembershipService.createSubscription({
        userId: 'user-scholar-2',
        planId: 'reader_monthly',
        currency: 'USD',
        paymentProvider: 'paypal',
      });

      const initialEnd = new Date(sub.currentPeriodEnd).getTime();

      const renewed = defaultMembershipService.processRenewalSuccess(sub.id, 'PAY-REC-999');
      expect(renewed.status).toBe('active');
      expect(renewed.invoices.length).toBe(2);
      expect(renewed.invoices[1].status).toBe('paid');
      expect(new Date(renewed.currentPeriodEnd).getTime()).toBeGreaterThan(initialEnd);
    });

    it('handles payment failure by granting 7 days grace period with past_due status', () => {
      const sub = defaultMembershipService.createSubscription({
        userId: 'user-scholar-3',
        planId: 'reader_monthly',
        currency: 'INR',
        paymentProvider: 'razorpay',
      });

      const failed = defaultMembershipService.processRenewalFailure(sub.id, 'Card expired');
      expect(failed.status).toBe('past_due');
      expect(failed.failedPaymentAttempts).toBe(1);
      expect(failed.gracePeriodEnd).toBeDefined();

      // Access is still permitted during grace period
      const check = defaultMembershipService.isAccessPermitted(failed);
      expect(check.permitted).toBe(true);
      expect(check.reason).toBe('grace_period');

      const userSub = defaultMembershipService.getUserActiveSubscription('user-scholar-3');
      expect(userSub).toBeDefined();
    });

    it('locks subscription to expired after 3 consecutive failed payment attempts', () => {
      const sub = defaultMembershipService.createSubscription({
        userId: 'user-scholar-4',
        planId: 'reader_monthly',
        currency: 'INR',
        paymentProvider: 'razorpay',
      });

      defaultMembershipService.processRenewalFailure(sub.id, 'Card declined 1');
      defaultMembershipService.processRenewalFailure(sub.id, 'Card declined 2');
      const locked = defaultMembershipService.processRenewalFailure(sub.id, 'Card declined 3');

      expect(locked.status).toBe('expired');
      expect(locked.failedPaymentAttempts).toBe(3);

      const check = defaultMembershipService.isAccessPermitted(locked);
      expect(check.permitted).toBe(false);
      expect(check.reason).toBe('expired');

      const userSub = defaultMembershipService.getUserActiveSubscription('user-scholar-4');
      expect(userSub).toBeNull();
    });

    it('handles subscription cancellation allowing access until currentPeriodEnd', () => {
      const sub = defaultMembershipService.createSubscription({
        userId: 'user-scholar-5',
        planId: 'reader_monthly',
        currency: 'INR',
        paymentProvider: 'razorpay',
      });

      const cancelled = defaultMembershipService.cancelSubscription(sub.id, false);
      expect(cancelled.cancelAtPeriodEnd).toBe(true);

      const check = defaultMembershipService.isAccessPermitted(cancelled);
      expect(check.permitted).toBe(true);
    });
  });

  describe('P3-T06-S2 & S4: Access Matrix & Paywall Checks', () => {
    const freeBookId = 'book-open-access';
    const paidBookId = 'book-scholarly-monograph';
    const previewChapterId = 'chapter-1-intro';
    const lockedChapterId = 'chapter-4-results';

    beforeEach(() => {
      defaultPaywallService.setBookAccessConfig({
        bookId: freeBookId,
        accessLevel: 'free',
        previewChapterId: 'ch-1',
        allowSampleAudio: true,
      });

      defaultPaywallService.setBookAccessConfig({
        bookId: paidBookId,
        accessLevel: 'paid',
        previewChapterId,
        allowSampleAudio: true,
      });
    });

    it('allows anyone to access open-access free books (pages, audio, PDF)', () => {
      const pageAccess = defaultPaywallService.canAccessContent({
        bookId: freeBookId,
        chapterId: 'any-chapter',
        contentType: 'page',
      });
      expect(pageAccess.allowed).toBe(true);
      expect(pageAccess.reason).toBe('free_book');

      const pdfAccess = defaultPaywallService.canAccessContent({
        bookId: freeBookId,
        chapterId: 'any-chapter',
        contentType: 'pdf',
      });
      expect(pdfAccess.allowed).toBe(true);
    });

    it('allows non-members to read pages and listen to audio for preview chapter only', () => {
      // Preview chapter page: allowed
      const previewPage = defaultPaywallService.canAccessContent({
        bookId: paidBookId,
        chapterId: previewChapterId,
        contentType: 'page',
      });
      expect(previewPage.allowed).toBe(true);
      expect(previewPage.reason).toBe('preview_chapter');

      // Preview chapter audio: allowed
      const previewAudio = defaultPaywallService.canAccessContent({
        bookId: paidBookId,
        chapterId: previewChapterId,
        contentType: 'audio',
      });
      expect(previewAudio.allowed).toBe(true);

      // Preview chapter PDF download: BLOCKED (PDF requires membership)
      const previewPdf = defaultPaywallService.canAccessContent({
        bookId: paidBookId,
        chapterId: previewChapterId,
        contentType: 'pdf',
      });
      expect(previewPdf.allowed).toBe(false);
      expect(previewPdf.reason).toBe('membership_required');
    });

    it('strictly denies non-members from accessing locked chapters of paid books', () => {
      const page = defaultPaywallService.canAccessContent({
        bookId: paidBookId,
        chapterId: lockedChapterId,
        contentType: 'page',
      });
      expect(page.allowed).toBe(false);
      expect(page.reason).toBe('membership_required');
      expect(page.previewChapterId).toBe(previewChapterId);

      const audio = defaultPaywallService.canAccessContent({
        bookId: paidBookId,
        chapterId: lockedChapterId,
        contentType: 'audio',
      });
      expect(audio.allowed).toBe(false);
      expect(audio.reason).toBe('membership_required');

      const pdf = defaultPaywallService.canAccessContent({
        bookId: paidBookId,
        chapterId: lockedChapterId,
        contentType: 'pdf',
      });
      expect(pdf.allowed).toBe(false);
      expect(pdf.reason).toBe('membership_required');
    });

    it('grants full access to the author/owner and admins', () => {
      const authorAccess = defaultPaywallService.canAccessContent({
        bookId: paidBookId,
        chapterId: lockedChapterId,
        contentType: 'pdf',
        isAuthorOrOwner: true,
      });
      expect(authorAccess.allowed).toBe(true);
      expect(authorAccess.reason).toBe('author_owner');

      const adminAccess = defaultPaywallService.canAccessContent({
        bookId: paidBookId,
        chapterId: lockedChapterId,
        contentType: 'pdf',
        userRole: 'admin',
      });
      expect(adminAccess.allowed).toBe(true);
      expect(adminAccess.reason).toBe('editorial_admin');
    });

    it('grants full access to active paying subscribers across all content', () => {
      defaultMembershipService.createSubscription({
        userId: 'scholar-subscriber-1',
        planId: 'reader_monthly',
        currency: 'INR',
        paymentProvider: 'razorpay',
      });

      const pageAccess = defaultPaywallService.canAccessContent({
        userId: 'scholar-subscriber-1',
        bookId: paidBookId,
        chapterId: lockedChapterId,
        contentType: 'page',
      });
      expect(pageAccess.allowed).toBe(true);
      expect(pageAccess.reason).toBe('active_member');

      const pdfAccess = defaultPaywallService.canAccessContent({
        userId: 'scholar-subscriber-1',
        bookId: paidBookId,
        chapterId: lockedChapterId,
        contentType: 'pdf',
      });
      expect(pdfAccess.allowed).toBe(true);
      expect(pdfAccess.reason).toBe('active_member');
    });

    it('grants access during past_due grace period with grace_period reason', () => {
      const sub = defaultMembershipService.createSubscription({
        userId: 'scholar-grace-1',
        planId: 'reader_monthly',
        currency: 'USD',
        paymentProvider: 'paypal',
      });

      defaultMembershipService.processRenewalFailure(sub.id, 'Card expired');

      const access = defaultPaywallService.canAccessContent({
        userId: 'scholar-grace-1',
        bookId: paidBookId,
        chapterId: lockedChapterId,
        contentType: 'page',
      });
      expect(access.allowed).toBe(true);
      expect(access.reason).toBe('grace_period');
    });
  });

  describe('P3-T06-S3: Tamper-Evident Watermarked PDF Downloads', () => {
    it('creates watermark config with HMAC email hash and unauthorized distribution disclaimer', () => {
      const watermark = defaultWatermarkService.createWatermarkConfig({
        userId: 'usr-12345',
        userEmail: 'dr.sharma@delhi-univ.ac.in',
        userName: 'Dr. Ramesh Sharma',
        bookId: 'book-ai-ethics',
        bookTitle: 'Ethics of Indic Artificial Intelligence',
      });

      expect(watermark.userHash).toBeDefined();
      expect(watermark.userHash.length).toBe(16);
      expect(watermark.watermarkText).toContain('Dr. Ramesh Sharma');
      expect(watermark.watermarkText).toContain('WAIMS Academic Press');
      expect(watermark.watermarkText).toContain('Unauthorized copying or distribution');

      // Verify constant-time HMAC check
      const valid = defaultWatermarkService.verifyWatermarkHash(
        'dr.sharma@delhi-univ.ac.in',
        watermark.userHash
      );
      expect(valid).toBe(true);

      const invalid = defaultWatermarkService.verifyWatermarkHash(
        'imposter@evil.com',
        watermark.userHash
      );
      expect(invalid).toBe(false);
    });

    it('applies anti-piracy watermark payload to PDF buffer', () => {
      const dummyPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF', 'utf-8');
      const watermark = defaultWatermarkService.createWatermarkConfig({
        userId: 'usr-45678',
        userEmail: 'prof.gupta@iitd.ac.in',
        userName: 'Prof. A. K. Gupta',
        bookId: 'book-quantum-comp',
        bookTitle: 'Quantum Computing and Cryptography',
      });

      const watermarked = defaultWatermarkService.applyWatermark(dummyPdf, watermark);
      expect(watermarked.length).toBeGreaterThan(dummyPdf.length);

      const outputStr = watermarked.toString('utf-8');
      expect(outputStr).toContain('% WAIMS_ANTI_PIRACY_WATERMARK');
      expect(outputStr).toContain('Prof. A. K. Gupta');
      expect(outputStr).toContain(watermark.userHash);
    });
  });
});

