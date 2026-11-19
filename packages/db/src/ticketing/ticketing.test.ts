import { describe, it, expect, beforeEach } from 'vitest';
import {
  EventTicketingEngine,
  renderWalletTicketHtml,
  verifyQrTicketToken,
  type TicketingActor
} from './ticketing-engine';
import { InMemoryAuditStore } from '../audit';
import { PaymentEngine } from '../payments/index';
import { EmailChannelAdapter } from '../notifications/email';

const SUPER_ADMIN: TicketingActor = { id: 'sa-1', role: 'super_admin', email: 'super@waims.org' };
const STAFF: TicketingActor = { id: 'staff-1', role: 'broadcast_media', email: 'desk@waims.org' };
const GUEST_READER: TicketingActor = { id: 'reader-1', role: 'reader', email: 'guest@example.com' };

describe('P5-T07 Event Ticketing & Signed QR Check-in', () => {
  let auditStore: InMemoryAuditStore;
  let paymentEngine: PaymentEngine;
  let engine: EventTicketingEngine;

  beforeEach(() => {
    auditStore = new InMemoryAuditStore();
    paymentEngine = new PaymentEngine();
    engine = new EventTicketingEngine(auditStore, paymentEngine);
    EmailChannelAdapter.reset();
  });

  it('never oversells capacity under concurrent Promise.all checkout requests on the last seats', async () => {
    const tier = engine.createTicketType(SUPER_ADMIN, {
      eventId: 'evt-annual-2026',
      name: 'General Admission',
      tier: 'general',
      priceInr: 1000,
      priceUsd: 15,
      capacity: 3
    });

    const attempts = Array.from({ length: 8 }, (_, idx) =>
      engine.checkoutTickets({
        ticketTypeId: tier.id,
        quantity: 1,
        currency: 'INR',
        attendeeName: `Guest ${idx + 1}`,
        attendeeEmail: `guest${idx + 1}@example.com`,
        buyerCountry: 'IN',
        buyerStateCode: '07'
      })
    );

    const results = await Promise.allSettled(attempts);
    const succeeded = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(succeeded).toHaveLength(3);
    expect(rejected).toHaveLength(5);
    expect(engine.listTicketTypes('evt-annual-2026')[0].remaining).toBe(0);
  });

  it('applies early-bird pricing + GST, signs QR tokens with HMAC-SHA256, rejects tampered QR, enforces staff-only one-time check-in', async () => {
    const nowMs = Date.parse('2026-11-01T10:00:00Z');
    const tier = engine.createTicketType(
      SUPER_ADMIN,
      {
        eventId: 'evt-awards-2026',
        name: 'Awards Gala Pass',
        tier: 'early_bird',
        priceInr: 2000,
        priceUsd: 30,
        earlyBirdPriceInr: 1500,
        earlyBirdPriceUsd: 20,
        earlyBirdUntil: '2026-11-15T00:00:00Z',
        capacity: 50
      },
      { nowMs }
    );

    // Anyone (guest without account) can buy a ticket
    const checkout = await engine.checkoutTickets(
      {
        // nosemgrep: unknown-value-with-script-tag -- test data next to an intentional XSS payload
        ticketTypeId: tier.id,
        quantity: 1,
        currency: 'INR',
        // nosemgrep: unknown-value-with-script-tag -- intentional XSS payload proving the sanitiser strips it
        attendeeName: 'Dr. Guest <script>x</script>',
        attendeeEmail: 'guest@example.com',
        buyerCountry: 'IN',
        buyerStateCode: '07'
      },
      // nosemgrep: unknown-value-with-script-tag -- test data next to an intentional XSS payload
      { buyerUserId: GUEST_READER.id, nowMs }
    );

    expect(checkout.tickets).toHaveLength(1);
    expect(checkout.tickets[0].unitPrice).toBe(1500);
    expect(checkout.tickets[0].tax.totalInvoiceAmount).toBe(1770); // 1500 + 18% GST
    expect(checkout.tickets[0].status).toBe('pending_payment');
    expect(checkout.tickets[0].qrToken).toBeNull();

    // Confirm payment -> issues signed QR token and sends confirmation email
    const confirmed = await engine.confirmOrderPayment(checkout.orderId, nowMs + 5000);
    const qrToken = confirmed[0].qrToken!;
    expect(qrToken).toBeTruthy();
    expect(verifyQrTicketToken(qrToken).valid).toBe(true);
    expect(verifyQrTicketToken(`${qrToken.slice(0, -2)}00`).valid).toBe(false);

    // Printable HTML escapes XSS
    const html = renderWalletTicketHtml(confirmed[0]);
    // nosemgrep: unknown-value-with-script-tag -- intentional XSS payload proving the sanitiser strips it
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;x&lt;/script&gt;');

    // Non-staff reader cannot perform check-in (A01)
    expect(() => engine.checkInTicket(GUEST_READER, { qrToken })).toThrow(/check-in staff/i);

    // Tampered token rejected (A08)
    const tamperedQr = `${qrToken.slice(0, -1)}${qrToken.endsWith('f') ? '0' : 'f'}`;
    expect(() => engine.checkInTicket(STAFF, { qrToken: tamperedQr })).toThrow(
      /Invalid or tampered QR/i
    );

    // First staff check-in succeeds
    const checkedIn = engine.checkInTicket(STAFF, { qrToken }, { nowMs: nowMs + 10000 });
    expect(checkedIn.status).toBe('checked_in');
    expect(checkedIn.checkedInBy).toBe(STAFF.id);

    // Second check-in of same QR strictly rejected (one-time use)
    expect(() => engine.checkInTicket(STAFF, { qrToken })).toThrow(/already checked in/i);

    expect(auditStore.query({ action: 'ticket_checked_in' })).toHaveLength(1);
    expect(EmailChannelAdapter.getSentEmails()).toHaveLength(1);
  });
});
