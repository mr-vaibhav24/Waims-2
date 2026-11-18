import { describe, it, expect, beforeEach } from 'vitest';
import { AppError } from '@waims/types';
import {
  RAW_TO_FINE_PRICE_LIST,
  RawToFineEngine,
  computeRawToFineQuote,
  getPublishedRawToFinePriceList
} from './index';

const CUSTOMER_A = {
  id: 'cust-a',
  role: 'author' as const,
  email: 'anita@waims.test',
  name: 'Dr. Anita Deshmukh'
};

const CUSTOMER_B = {
  id: 'cust-b',
  role: 'author' as const,
  email: 'other@waims.test',
  name: 'Dr. Other Customer'
};

const CONSULTANT = {
  id: 'staff-1',
  role: 'admin' as const,
  email: 'consultant@waims.org',
  name: 'WAIMS Senior Consultant'
};

describe('P6-T02 Raw to Fine Service Flow', () => {
  let engine: RawToFineEngine;

  beforeEach(() => {
    engine = new RawToFineEngine();
  });

  it('publishes deterministic fixed price list and computes exact GST quotes', () => {
    const list = getPublishedRawToFinePriceList();
    expect(list.map(t => t.level)).toEqual(['beginner', 'mid', 'ready']);

    // Intra-state Delhi (07) -> 9% CGST + 9% SGST = 18%
    const midQuoteInr = computeRawToFineQuote({
      level: 'mid',
      pages: 100,
      currency: 'INR',
      buyerCountry: 'IN',
      buyerStateCode: '07'
    });
    const expectedSubtotal = RAW_TO_FINE_PRICE_LIST.mid.baseFeeInr + 100 * RAW_TO_FINE_PRICE_LIST.mid.perPageInr;
    expect(midQuoteInr.subtotal).toBe(expectedSubtotal);
    expect(midQuoteInr.gst.cgstRate).toBe(0.09);
    expect(midQuoteInr.gst.sgstRate).toBe(0.09);
    expect(midQuoteInr.totalAmount).toBe(Math.round(expectedSubtotal * 1.18 * 100) / 100);

    // Export (US) -> 0% GST
    const readyQuoteUsd = computeRawToFineQuote({
      level: 'ready',
      pages: 50,
      currency: 'USD',
      buyerCountry: 'US'
    });
    expect(readyQuoteUsd.gst.totalTaxAmount).toBe(0);
    expect(readyQuoteUsd.totalAmount).toBe(
      RAW_TO_FINE_PRICE_LIST.ready.baseFeeUsd + 50 * RAW_TO_FINE_PRICE_LIST.ready.perPageUsd
    );
  });

  it('rejects virus-infected files and non-DOCX/PDF uploads (OWASP A08)', async () => {
    await expect(
      engine.createOrder(CUSTOMER_A, {
        title: 'Infected Draft',
        fileName: 'draft.docx',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        sizeBytes: 102400,
        pageCount: 25,
        virusScanStatus: 'infected',
        currency: 'INR',
        buyerCountry: 'IN'
      })
    ).rejects.toMatchObject({ statusCode: 400, code: 'VIRUS_DETECTED' });

    await expect(
      engine.createOrder(CUSTOMER_A, {
        title: 'Disguised Executable',
        fileName: 'payload.exe',
        mimeType: 'application/pdf',
        sizeBytes: 10240,
        pageCount: 10,
        virusScanStatus: 'clean',
        currency: 'INR',
        buyerCountry: 'IN'
      })
    ).rejects.toMatchObject({ statusCode: 400, code: 'UNSUPPORTED_FILE_TYPE' });
  });

  it('runs complete DOCX upload -> AI pre-assessment (fail-closed) -> consultant confirm -> payment -> tracking -> signed PDF/DOCX/HTML delivery -> publishing handoff', async () => {
    // 1. Upload sample DOCX
    const order = await engine.createOrder(CUSTOMER_A, {
      title: 'Rural Healthcare Systems in Maharashtra',
      fileName: 'rural-healthcare-draft.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      sizeBytes: 2_400_000,
      pageCount: 120,
      virusScanStatus: 'clean',
      bookingId: 'booking-free-call-1',
      currency: 'INR',
      buyerCountry: 'IN',
      buyerStateCode: '27'
    });
    expect(order.status).toBe('uploaded');
    expect(order.dpdpPrivateOnly).toBe(true);
    expect(order.expectedDeliveryDate).toBeTruthy();

    // A01: Customer B cannot access Customer A's order
    expect(() => engine.getOrder(CUSTOMER_B, order.id)).toThrow(/Forbidden/i);
    expect(engine.listOrders(CUSTOMER_B)).toHaveLength(0);

    // 2. AI pre-assessment fails closed with 503 if AI Gateway is down
    engine.setAiPreAssessor(async () => {
      throw new AppError('AI Gateway unavailable', 503, 'AI_GATEWAY_UNAVAILABLE');
    });
    await expect(engine.runAiPreAssessment(CONSULTANT, order.id)).rejects.toMatchObject({
      statusCode: 503,
      code: 'AI_GATEWAY_UNAVAILABLE'
    });

    // AI pre-assessment succeeds when gateway is online
    engine.setAiPreAssessor(async () => ({
      suggestedLevel: 'mid',
      rationale: 'Clear chapter hierarchy with citations requiring substantive formatting.'
    }));
    const preAssessed = await engine.runAiPreAssessment(CONSULTANT, order.id);
    expect(preAssessed.aiPreAssessment?.suggestedLevel).toBe('mid');

    // 3. Consultant confirms level -> generates fixed-price GST quote
    const quoted = await engine.confirmLevelAndQuote(CONSULTANT, order.id, {
      confirmedLevel: 'mid',
      confirmedPages: 120,
      consultantNotes: 'Verified 120 pages during free discovery call.'
    });
    expect(quoted.status).toBe('quoted');
    expect(quoted.quote?.subtotal).toBe(
      RAW_TO_FINE_PRICE_LIST.mid.baseFeeInr + 120 * RAW_TO_FINE_PRICE_LIST.mid.perPageInr
    );
    expect(quoted.quote?.gst.igstRate).toBe(0.18);

    // 4. Customer accepts quote -> creates real payment checkout order
    const accepted = await engine.acceptQuote(CUSTOMER_A, order.id);
    expect(accepted.order.status).toBe('awaiting_payment');
    expect(accepted.checkoutUrl).toContain('http');
    expect(accepted.paymentOrderId).toContain(order.id);

    // 5. Work tracking updates (paid -> in_progress)
    const paid = await engine.updateWorkTracking(CONSULTANT, order.id, {
      status: 'paid',
      note: 'Payment verified via GoKwik'
    });
    expect(paid.paidAt).toBeTruthy();

    const inProgress = await engine.updateWorkTracking(CONSULTANT, order.id, {
      status: 'in_progress',
      note: 'Copyediting round 1 underway',
      incrementRevision: true
    });
    expect(inProgress.revisionCount).toBe(1);

    // Cannot mark delivered before attaching deliverables
    await expect(
      engine.updateWorkTracking(CONSULTANT, order.id, { status: 'delivered' })
    ).rejects.toMatchObject({ statusCode: 409, code: 'MISSING_DELIVERABLES' });

    // 6. Attach PDF, DOCX, and HTML deliverables
    await engine.attachDeliverable(CONSULTANT, order.id, {
      format: 'pdf',
      fileName: 'rural-healthcare-final.pdf',
      sizeBytes: 3_100_000
    });
    await engine.attachDeliverable(CONSULTANT, order.id, {
      format: 'docx',
      fileName: 'rural-healthcare-final.docx',
      sizeBytes: 2_600_000
    });
    await engine.attachDeliverable(CONSULTANT, order.id, {
      format: 'html',
      fileName: 'rural-healthcare-final.html',
      sizeBytes: 850_000
    });

    const delivered = await engine.updateWorkTracking(CONSULTANT, order.id, {
      status: 'delivered',
      note: 'Final PDF, DOCX, and HTML uploaded.'
    });
    expect(delivered.status).toBe('delivered');
    expect(delivered.deliverables).toHaveLength(3);

    // 7. Signed private download links verified with HMAC-SHA256
    const links = engine.generateSignedDeliverableLinks(CUSTOMER_A, order.id);
    expect(links).toHaveLength(3);
    const pdfLink = links.find(l => l.format === 'pdf')!;
    const parsedUrl = new URL(`https://waims.org${pdfLink.downloadUrl}`);
    const verified = engine.verifySignedDeliverableLink(
      CUSTOMER_A,
      order.id,
      parsedUrl.searchParams.get('deliverableId')!,
      Number(parsedUrl.searchParams.get('expires')),
      parsedUrl.searchParams.get('token')!
    );
    expect(verified.fileName).toBe('rural-healthcare-final.pdf');

    // Tampered token rejected
    expect(() =>
      engine.verifySignedDeliverableLink(
        CUSTOMER_A,
        order.id,
        pdfLink.deliverableId,
        Number(parsedUrl.searchParams.get('expires')),
        '0'.repeat(64)
      )
    ).toThrow(/Invalid signed deliverable token/i);

    // Other customer rejected even with valid token
    expect(() =>
      engine.verifySignedDeliverableLink(
        CUSTOMER_B,
        order.id,
        pdfLink.deliverableId,
        Number(parsedUrl.searchParams.get('expires')),
        parsedUrl.searchParams.get('token')!
      )
    ).toThrow(/Forbidden/i);

    // 8. Optional handoff to publishing
    const handedOff = await engine.handoffToPublishing(CUSTOMER_A, order.id, {
      targetBookId: 'book-health-2026',
      notes: 'Ready for WAIMS thematic book placement'
    });
    expect(handedOff.status).toBe('handed_off_to_publishing');
    expect(handedOff.publishingHandoff?.targetBookId).toBe('book-health-2026');
  });
});
