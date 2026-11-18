import { describe, it, expect, beforeEach } from 'vitest';
import {
  DealPipelineEngine,
  renderPrintableQuoteHtml,
  type DealActor
} from './index';
import { InMemoryAuditStore } from '../audit';
import { PaymentEngine } from '../payments/index';
import { EmailChannelAdapter } from '../notifications/email';
import { defaultNotificationStore } from '../notifications/store';

const ADMIN: DealActor = {
  id: 'admin-1',
  role: 'admin',
  email: 'admin@waims.org',
  name: 'WAIMS Admin'
};

const CONSULTANT_A: DealActor = {
  id: 'consultant-a',
  role: 'proofreader',
  email: 'consultant-a@waims.org',
  name: 'Consultant A'
};

const CONSULTANT_B: DealActor = {
  id: 'consultant-b',
  role: 'broadcast_media',
  email: 'consultant-b@waims.org',
  name: 'Consultant B'
};

const CUSTOMER: DealActor = {
  id: 'customer-1',
  role: 'author',
  email: 'client@university.edu',
  name: 'University Client'
};

const OTHER_CUSTOMER: DealActor = {
  id: 'customer-2',
  role: 'author',
  email: 'other@university.edu',
  name: 'Other Client'
};

describe('P6-T03 Deal Pipeline (CRM-lite)', () => {
  let auditStore: InMemoryAuditStore;
  let paymentEngine: PaymentEngine;
  let engine: DealPipelineEngine;

  beforeEach(() => {
    auditStore = new InMemoryAuditStore();
    paymentEngine = new PaymentEngine();
    engine = new DealPipelineEngine(auditStore, paymentEngine);
    EmailChannelAdapter.reset();
    defaultNotificationStore.reset();
  });

  it('starts completely empty with zero fabricated deals', () => {
    expect(engine.listDeals(ADMIN)).toEqual([]);
    const board = engine.getBoard(ADMIN);
    expect(board.totalDeals).toBe(0);
    expect(board.totalPipelineValue).toBe(0);
    expect(board.columns).toHaveLength(7);
  });

  it('links bookings idempotently and executes full lead -> quote (GST) -> won (payment order) -> delivery -> closed flow with customer emails and audit trail', async () => {
    const nowMs = Date.parse('2026-11-18T10:00:00Z');
    const validUntil = '2026-12-01T10:00:00Z';

    // 1. Booking creates deal in consultation stage
    const created = await engine.createDeal(
      CUSTOMER,
      {
        title: 'Department Research Portal Website',
        serviceType: 'website_development',
        buyerCountry: 'IN',
        buyerStateCode: '27', // Maharashtra -> inter-state 18% IGST
        bookingId: 'bk-consult-101',
        requirements: 'Build institutional journal and faculty directory portal.'
      },
      { nowMs, ipAddress: '203.0.113.5' }
    );
    expect(created.stage).toBe('consultation');
    expect(created.bookingId).toBe('bk-consult-101');

    // Duplicate booking link returns same deal idempotently
    const sameDeal = await engine.createDeal(CUSTOMER, {
      title: 'Duplicate attempt',
      serviceType: 'website_development',
      bookingId: 'bk-consult-101',
      requirements: 'Duplicate call'
    });
    expect(sameDeal.id).toBe(created.id);
    expect(engine.findDealByBookingId(ADMIN, 'bk-consult-101')?.id).toBe(created.id);

    // 2. Admin assigns Consultant A
    const assigned = await engine.updateDeal(
      ADMIN,
      created.id,
      { assignedConsultantId: CONSULTANT_A.id },
      { nowMs: nowMs + 1000 }
    );
    expect(assigned.assignedConsultantId).toBe(CONSULTANT_A.id);

    // 3. Consultant A issues itemized GST quote (50,000 + 18% IGST = 59,000)
    const { deal: quotedDeal, quote } = await engine.createQuote(
      CONSULTANT_A,
      created.id,
      {
        currency: 'INR',
        validUntil,
        items: [
          { description: 'Custom Next.js Portal Build', quantity: 1, unitPrice: 40000 },
          { description: 'Accessibility & SEO Setup', quantity: 1, unitPrice: 12000, discountAmount: 2000 }
        ],
        notes: '50% upfront upon acceptance.'
      },
      { nowMs: nowMs + 2000 }
    );
    expect(quotedDeal.stage).toBe('quote');
    expect(quote.tax.taxType).toBe('inter_state');
    expect(quote.tax.taxableAmount).toBe(50000);
    expect(quote.tax.igstAmount).toBe(9000);
    expect(quote.tax.totalInvoiceAmount).toBe(59000);
    expect(quote.items[0].sacCode).toBe('998314');

    // Printable quote HTML escapes untrusted characters
    const html = renderPrintableQuoteHtml(quotedDeal, quote);
    expect(html).toContain(quote.quoteNumber);
    expect(html).toContain('IGST (18%)');
    expect(html).toContain('INR 59000.00');

    // 4. Customer accepts quote -> stage becomes won + real PaymentEngine order is created
    const wonRes = await engine.acceptQuoteAndWin(
      CUSTOMER,
      created.id,
      { quoteId: quote.id },
      { nowMs: nowMs + 3000 }
    );
    expect(wonRes.deal.stage).toBe('won');
    expect(wonRes.quote.status).toBe('accepted');
    expect(wonRes.deal.paymentOrderId).toBeTruthy();
    expect(wonRes.order.amount).toBe(59000);
    expect(wonRes.order.currency).toBe('INR');
    expect(wonRes.order.status).toBe('pending');
    expect(paymentEngine.getOrder(wonRes.order.orderId)?.amount).toBe(59000);

    // 5. Consultant A advances won -> delivery -> closed
    const delivering = await engine.updateDeal(
      CONSULTANT_A,
      created.id,
      { stage: 'delivery', expectedDeliveryDate: '2026-12-20T00:00:00Z' },
      { nowMs: nowMs + 4000 }
    );
    expect(delivering.stage).toBe('delivery');

    const closed = await engine.updateDeal(
      CONSULTANT_A,
      created.id,
      { stage: 'closed', reason: 'Portal launched and signed off' },
      { nowMs: nowMs + 5000 }
    );
    expect(closed.stage).toBe('closed');

    // Terminal stage rejects further transitions
    await expect(
      engine.updateDeal(ADMIN, created.id, { stage: 'delivery' })
    ).rejects.toThrow(/Invalid stage transition/i);

    // Customer received status emails along the lifecycle
    const emails = EmailChannelAdapter.getSentEmails();
    expect(emails.length).toBeGreaterThanOrEqual(5);
    expect(emails.every((e) => e.recipient === CUSTOMER.email)).toBe(true);

    // A09 audit logs recorded every milestone
    const actions = auditStore.query({ entityType: 'deal', entityId: created.id }).map((a) => a.action);
    expect(actions).toContain('deal_created');
    expect(actions).toContain('deal_assigned');
    expect(actions).toContain('deal_quote_created');
    expect(actions).toContain('deal_stage_changed');
    expect(actions).toContain('deal_won_order_created');
  });

  it('enforces A01 consultant isolation, customer scoping, and admin-only consultant reassignment', async () => {
    const dealA = await engine.createDeal(ADMIN, {
      title: 'Website for College A',
      serviceType: 'website_development',
      customerId: CUSTOMER.id,
      customerName: CUSTOMER.name,
      customerEmail: CUSTOMER.email,
      assignedConsultantId: CONSULTANT_A.id,
      requirements: 'College A portal'
    });

    const dealB = await engine.createDeal(ADMIN, {
      title: 'Raw to Fine for Lab B',
      serviceType: 'raw_to_fine',
      customerId: OTHER_CUSTOMER.id,
      customerName: OTHER_CUSTOMER.name,
      customerEmail: OTHER_CUSTOMER.email,
      assignedConsultantId: CONSULTANT_B.id,
      requirements: 'Annual report formatting'
    });

    // Consultant A sees ONLY dealA
    expect(engine.listDeals(CONSULTANT_A).map((d) => d.id)).toEqual([dealA.id]);
    expect(engine.getBoard(CONSULTANT_A).totalDeals).toBe(1);
    expect(() => engine.getDeal(CONSULTANT_A, dealB.id)).toThrow(/permission/i);
    await expect(
      engine.updateDeal(CONSULTANT_A, dealB.id, { stage: 'consultation' })
    ).rejects.toThrow(/assigned consultant/i);

    // Consultant A cannot reassign dealA to Consultant B
    await expect(
      engine.updateDeal(CONSULTANT_A, dealA.id, { assignedConsultantId: CONSULTANT_B.id })
    ).rejects.toThrow(/Only admins/i);

    // Customer sees only their own deal and cannot change stages directly
    expect(engine.listDeals(CUSTOMER).map((d) => d.id)).toEqual([dealA.id]);
    expect(() => engine.getDeal(CUSTOMER, dealB.id)).toThrow(/permission/i);
    await expect(
      engine.updateDeal(CUSTOMER, dealA.id, { stage: 'consultation' })
    ).rejects.toThrow(/assigned consultant/i);

    // Admin sees both deals on the board
    expect(engine.getBoard(ADMIN).totalDeals).toBe(2);
  });

  it('blocks accepting expired quotes and computes intra-state Delhi CGST+SGST & export 0% correctly', async () => {
    const nowMs = Date.parse('2026-11-18T10:00:00Z');
    const delhiDeal = await engine.createDeal(
      ADMIN,
      {
        title: 'Delhi Institution Portal',
        serviceType: 'website_development',
        customerId: CUSTOMER.id,
        customerName: CUSTOMER.name,
        customerEmail: CUSTOMER.email,
        buyerCountry: 'IN',
        buyerStateCode: '07',
        assignedConsultantId: CONSULTANT_A.id,
        requirements: 'Delhi portal'
      },
      { nowMs }
    );

    const { quote } = await engine.createQuote(
      CONSULTANT_A,
      delhiDeal.id,
      {
        currency: 'INR',
        validUntil: '2026-11-19T10:00:00Z',
        items: [{ description: 'Design + Dev', quantity: 1, unitPrice: 20000 }]
      },
      { nowMs }
    );
    expect(quote.tax.taxType).toBe('intra_state');
    expect(quote.tax.cgstAmount).toBe(1800);
    expect(quote.tax.sgstAmount).toBe(1800);
    expect(quote.tax.totalInvoiceAmount).toBe(23600);

    // Attempt acceptance after expiry fails cleanly
    await expect(
      engine.acceptQuoteAndWin(
        CUSTOMER,
        delhiDeal.id,
        { quoteId: quote.id },
        { nowMs: Date.parse('2026-11-20T10:00:00Z') }
      )
    ).rejects.toThrow(/expired/i);

    // International export deal gets 0% GST
    const exportDeal = await engine.createDeal(ADMIN, {
      title: 'UK University Showcase',
      serviceType: 'website_development',
      customerId: CUSTOMER.id,
      customerName: CUSTOMER.name,
      customerEmail: CUSTOMER.email,
      buyerCountry: 'GB',
      requirements: 'International site'
    });
    const { quote: exportQuote } = await engine.createQuote(
      ADMIN,
      exportDeal.id,
      {
        currency: 'GBP',
        validUntil: '2026-12-10T00:00:00Z',
        items: [{ description: 'Portal Build', quantity: 1, unitPrice: 1500 }]
      },
      { nowMs }
    );
    expect(exportQuote.tax.taxType).toBe('export_zero_rated');
    expect(exportQuote.tax.totalTaxAmount).toBe(0);
    expect(exportQuote.tax.totalInvoiceAmount).toBe(1500);
  });

  it('escapes HTML characters in printable quote documents to prevent stored XSS', async () => {
    const deal = await engine.createDeal(ADMIN, {
      title: '<script>alert(1)</script> Portal',
      serviceType: 'website_development',
      customerId: CUSTOMER.id,
      customerName: '<b>Client</b>',
      customerEmail: CUSTOMER.email,
      requirements: 'Safe HTML check'
    });
    const { quote } = await engine.createQuote(ADMIN, deal.id, {
      currency: 'INR',
      validUntil: '2099-01-01T00:00:00Z',
      items: [{ description: '<img src=x onerror=alert(1)>', quantity: 1, unitPrice: 1000 }]
    });
    const html = renderPrintableQuoteHtml(deal, quote);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});
