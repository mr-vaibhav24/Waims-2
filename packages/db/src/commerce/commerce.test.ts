import { describe, it, expect, beforeEach } from 'vitest';
import {
  calculateGstBreakdown,
  isValidGstin,
  resolveBuyerStateCode,
  GstInvoiceGenerator,
  SubscriptionEngine,
  CouponEngine,
  DEFAULT_PRICING_PLANS,
  DEFAULT_ADDONS,
} from './index';

describe('P2-T18 Commerce, Pricing, GST & Subscriptions', () => {
  beforeEach(() => {
    SubscriptionEngine.reset();
    CouponEngine.reset();
  });

  describe('GST Tax Calculation', () => {
    it('calculates intra-state tax (Delhi -> Delhi: 9% CGST + 9% SGST)', () => {
      const res = calculateGstBreakdown({
        taxableAmount: 1000,
        buyerCountry: 'IN',
        buyerStateCode: '07', // Delhi
      });

      expect(res.taxType).toBe('intra_state');
      expect(res.cgstRate).toBe(0.09);
      expect(res.cgstAmount).toBe(90);
      expect(res.sgstRate).toBe(0.09);
      expect(res.sgstAmount).toBe(90);
      expect(res.igstAmount).toBe(0);
      expect(res.totalTaxAmount).toBe(180);
      expect(res.totalInvoiceAmount).toBe(1180);
    });

    it('calculates inter-state tax (Delhi -> Maharashtra: 18% IGST)', () => {
      const res = calculateGstBreakdown({
        taxableAmount: 4999,
        buyerCountry: 'IN',
        buyerStateCode: '27', // Maharashtra
      });

      expect(res.taxType).toBe('inter_state');
      expect(res.cgstAmount).toBe(0);
      expect(res.sgstAmount).toBe(0);
      expect(res.igstRate).toBe(0.18);
      expect(res.igstAmount).toBe(899.82);
      expect(res.totalTaxAmount).toBe(899.82);
      expect(res.totalInvoiceAmount).toBe(5898.82);
    });

    it('calculates zero-rated tax for international export of services', () => {
      const res = calculateGstBreakdown({
        taxableAmount: 69,
        buyerCountry: 'US',
      });

      expect(res.taxType).toBe('export_zero_rated');
      expect(res.cgstAmount).toBe(0);
      expect(res.sgstAmount).toBe(0);
      expect(res.igstAmount).toBe(0);
      expect(res.totalTaxAmount).toBe(0);
      expect(res.totalInvoiceAmount).toBe(69);
    });

    it('validates 15-character GSTINs accurately', () => {
      expect(isValidGstin('07AABCW1234F1Z5')).toBe(true);
      expect(isValidGstin('27AABCU9603R1ZM')).toBe(true);
      expect(isValidGstin('INVALID_GSTIN')).toBe(false);
      expect(isValidGstin('999999999999999')).toBe(false);
    });

    it('extracts state code from valid GSTIN', () => {
      expect(resolveBuyerStateCode('27AABCU9603R1ZM')).toBe('27');
      expect(resolveBuyerStateCode(undefined, '09')).toBe('09');
    });
  });

  describe('GST Invoice Generator', () => {
    it('creates a compliant GST tax invoice with digital seal', () => {
      const invoice = GstInvoiceGenerator.createInvoice({
        buyer: {
          name: 'Prof. Sharma',
          email: 'sharma@iitd.ac.in',
          address: 'IIT Delhi Campus, Hauz Khas, New Delhi',
          stateCode: '07',
          countryCode: 'IN',
        },
        items: [
          {
            description: 'Individual Author Pro Plan',
            unitPrice: 4999,
          },
        ],
        paymentDetails: {
          orderId: 'ord_12345',
          paymentId: 'pay_67890',
          paymentProvider: 'gokwik',
        },
        sequenceNumber: 42,
        invoiceDate: new Date('2026-05-15T10:00:00Z'),
      });

      expect(invoice.invoiceNumber).toBe('WAIMS/2026-27/0042');
      expect(invoice.financialYear).toBe('2026-27');
      expect(invoice.tax.taxType).toBe('intra_state');
      expect(invoice.tax.totalInvoiceAmount).toBe(5898.82);
      expect(invoice.digitalSealHash).toBeDefined();
      expect(invoice.digitalSealHash.length).toBe(64); // SHA-256

      const html = GstInvoiceGenerator.renderHtmlInvoice(invoice);
      expect(html).toContain('TAX INVOICE');
      expect(html).toContain('WAIMS/2026-27/0042');
      expect(html).toContain('998431');
    });
  });

  describe('Subscription Quota Engine', () => {
    it('enforces book project and AI check quotas', () => {
      const sub = SubscriptionEngine.createSubscription({
        userId: 'user_123',
        planId: 'student_author', // 1 project, 3 AI checks
      });

      expect(sub.quotas.bookProjectsLimit).toBe(1);
      expect(sub.quotas.bookProjectsUsed).toBe(0);

      // 1st project allowed
      expect(SubscriptionEngine.canCreateProject(sub.id).allowed).toBe(true);
      SubscriptionEngine.recordProjectCreation(sub.id);

      // 2nd project blocked by quota
      const check2 = SubscriptionEngine.canCreateProject(sub.id);
      expect(check2.allowed).toBe(false);
      expect(check2.reason).toContain('quota exceeded');

      // AI checks
      expect(SubscriptionEngine.canPerformAiCheck(sub.id).allowed).toBe(true);
      SubscriptionEngine.recordAiCheck(sub.id);
      SubscriptionEngine.recordAiCheck(sub.id);
      SubscriptionEngine.recordAiCheck(sub.id);
      expect(SubscriptionEngine.canPerformAiCheck(sub.id).allowed).toBe(false);
    });

    it('allows unlimited usage on Enterprise plans', () => {
      const sub = SubscriptionEngine.createSubscription({
        userId: 'user_enterprise',
        planId: 'enterprise_publisher',
      });

      expect(sub.quotas.bookProjectsLimit).toBe(-1);
      expect(SubscriptionEngine.canCreateProject(sub.id).allowed).toBe(true);
      expect(SubscriptionEngine.canPerformAiCheck(sub.id).allowed).toBe(true);
    });
  });

  describe('Coupon Engine', () => {
    it('applies percentage coupon with min purchase check', () => {
      const valid = CouponEngine.validateCoupon('WELCOME20', 2000);
      expect(valid.valid).toBe(true);
      expect(valid.discountAmount).toBe(400); // 20% of 2000

      const belowMin = CouponEngine.validateCoupon('WELCOME20', 500);
      expect(belowMin.valid).toBe(false);
      expect(belowMin.reason).toContain('Minimum purchase');
    });

    it('applies fixed discount coupon', () => {
      const valid = CouponEngine.validateCoupon('SCHOLAR500', 999, 'student_author');
      expect(valid.valid).toBe(true);
      expect(valid.discountAmount).toBe(500);
    });

    it('rejects coupon for disallowed plan', () => {
      const res = CouponEngine.validateCoupon('SCHOLAR500', 50000, 'academic_institution');
      expect(res.valid).toBe(false);
      expect(res.reason).toContain('not applicable');
    });
  });

  describe('Catalog Definitions', () => {
    it('has standard plans and add-ons with SAC codes', () => {
      expect(DEFAULT_PRICING_PLANS.length).toBeGreaterThanOrEqual(5);
      expect(DEFAULT_ADDONS.length).toBeGreaterThanOrEqual(5);
      expect(DEFAULT_PRICING_PLANS.every((p) => p.sacCode === '998431')).toBe(true);
    });
  });
});

