import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  AppError,
  CheckInTicketRequestSchema,
  CheckoutEventTicketRequestSchema,
  CreateTicketTypeRequestSchema,
  type CheckInTicketRequest,
  type CheckoutEventTicketRequest,
  type CheckoutSessionResponse,
  type CreateTicketTypeRequest,
  type EventTicketTypeRecord,
  type IssuedEventTicket,
  type UserRole
} from '@waims/types';
import { defaultAuditStore, type InMemoryAuditStore } from '../audit';
import { calculateGstBreakdown } from '../commerce/tax';
import { NotificationService } from '../notifications/service';
import { defaultPaymentEngine, type PaymentEngine } from '../payments/index';

export interface TicketingActor {
  id: string;
  role: UserRole;
  email?: string;
}

const DEV_EPHEMERAL_SECRET = randomBytes(32).toString('hex');

function getTicketSigningSecret(): string {
  const configured = process.env.WAIMS_TICKET_HMAC_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new AppError(
      'WAIMS_TICKET_HMAC_SECRET (32+ chars) is required in production.',
      500,
      'TICKET_SECRET_NOT_CONFIGURED'
    );
  }
  return DEV_EPHEMERAL_SECRET;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function signQrTicketToken(ticketId: string, eventId: string): string {
  const nonce = randomBytes(8).toString('hex');
  const payload = `${ticketId}.${eventId}.${nonce}`;
  const sig = createHmac('sha256', getTicketSigningSecret()).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifyQrTicketToken(
  token: string
): { valid: boolean; ticketId?: string; eventId?: string } {
  const parts = token.split('.');
  if (parts.length !== 4) return { valid: false };
  const [ticketId, eventId, nonce, providedHex] = parts;
  if (!ticketId || !eventId || !nonce || !providedHex || providedHex.length !== 64) {
    return { valid: false };
  }
  const payload = `${ticketId}.${eventId}.${nonce}`;
  const expectedHex = createHmac('sha256', getTicketSigningSecret()).update(payload).digest('hex');
  const a = Buffer.from(providedHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length !== b.length) return { valid: false };
  if (!timingSafeEqual(a, b)) return { valid: false };
  return { valid: true, ticketId, eventId };
}

export function renderWalletTicketHtml(ticket: IssuedEventTicket): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><title>WAIMS Event Pass ${escapeHtml(ticket.ticketCode)}</title></head>
<body>
  <main>
    <h1>WAIMS Event Entry Pass</h1>
    <p><strong>Ticket Code:</strong> ${escapeHtml(ticket.ticketCode)}</p>
    <p><strong>Tier:</strong> ${escapeHtml(ticket.ticketTypeName)}</p>
    <p><strong>Attendee:</strong> ${escapeHtml(ticket.attendeeName)} (${escapeHtml(ticket.attendeeEmail)})</p>
    <p><strong>Status:</strong> ${escapeHtml(ticket.status)}</p>
    <p><strong>Total Paid (incl. GST):</strong> ${escapeHtml(ticket.currency)} ${ticket.tax.totalInvoiceAmount.toFixed(2)}</p>
    ${ticket.qrToken ? `<p><strong>QR Payload:</strong> <code>${escapeHtml(ticket.qrToken)}</code></p>` : '<p>Payment pending — QR activates after confirmation.</p>'}
  </main>
</body>
</html>`;
}

function isTicketAdmin(role: UserRole): boolean {
  return role === 'super_admin' || role === 'admin';
}

function isCheckInStaff(role: UserRole): boolean {
  return role === 'super_admin' || role === 'admin' || role === 'broadcast_media';
}

/**
 * Event Ticketing & One-Time Signed QR Check-In Engine (P5-T07).
 * Open to anyone; strictly decoupled from award nominations; starts empty.
 */
export class EventTicketingEngine {
  private ticketTypes: Map<string, EventTicketTypeRecord> = new Map();
  private tickets: Map<string, IssuedEventTicket> = new Map();
  private ticketCounter = 0;
  private readonly auditStore: InMemoryAuditStore;
  private readonly paymentEngine: PaymentEngine;

  constructor(
    auditStore: InMemoryAuditStore = defaultAuditStore,
    paymentEngine: PaymentEngine = defaultPaymentEngine
  ) {
    this.auditStore = auditStore;
    this.paymentEngine = paymentEngine;
  }

  public reset(): void {
    this.ticketTypes.clear();
    this.tickets.clear();
    this.ticketCounter = 0;
  }

  public createTicketType(
    actor: TicketingActor,
    rawInput: CreateTicketTypeRequest,
    meta?: { ipAddress?: string; nowMs?: number }
  ): EventTicketTypeRecord {
    if (!isTicketAdmin(actor.role)) {
      throw new AppError('Only admins can configure event ticket types.', 403, 'FORBIDDEN');
    }

    const parsed = CreateTicketTypeRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }

    const input = parsed.data;
    const nowIso = new Date(meta?.nowMs ?? Date.now()).toISOString();
    const record: EventTicketTypeRecord = {
      id: randomUUID(),
      eventId: input.eventId,
      name: input.name,
      tier: input.tier,
      description: input.description,
      priceInr: input.priceInr,
      priceUsd: input.priceUsd,
      earlyBirdPriceInr: input.earlyBirdPriceInr,
      earlyBirdPriceUsd: input.earlyBirdPriceUsd,
      earlyBirdUntil: input.earlyBirdUntil,
      capacity: input.capacity,
      soldCount: 0,
      remaining: input.capacity,
      isActive: true,
      createdBy: actor.id,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    this.ticketTypes.set(record.id, record);

    this.auditStore.append({
      actorId: actor.id,
      action: 'ticket_type_created',
      entityType: 'event_ticket_type',
      entityId: record.id,
      metadata: {
        eventId: record.eventId,
        name: record.name,
        capacity: record.capacity,
        priceInr: record.priceInr
      },
      ipAddress: meta?.ipAddress
    });

    return { ...record };
  }

  public listTicketTypes(eventId?: string): EventTicketTypeRecord[] {
    return Array.from(this.ticketTypes.values())
      .filter((t) => t.isActive && (!eventId || t.eventId === eventId))
      .map((t) => ({ ...t, remaining: Math.max(0, t.capacity - t.soldCount) }));
  }

  /**
   * Atomically reserves capacity BEFORE async payment checkout so concurrent requests can NEVER oversell.
   */
  public async checkoutTickets(
    rawInput: CheckoutEventTicketRequest,
    options?: { buyerUserId?: string; ipAddress?: string; nowMs?: number }
  ): Promise<{
    tickets: IssuedEventTicket[];
    checkoutSession: CheckoutSessionResponse;
    orderId: string;
  }> {
    const parsed = CheckoutEventTicketRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }

    const input = parsed.data;
    const ticketType = this.ticketTypes.get(input.ticketTypeId);
    if (!ticketType || !ticketType.isActive) {
      throw new AppError('Ticket type not found or inactive.', 404, 'TICKET_TYPE_NOT_FOUND');
    }

    // Synchronous atomic capacity lock (prevents overselling under Promise.all concurrency)
    if (ticketType.soldCount + input.quantity > ticketType.capacity) {
      throw new AppError(
        `Insufficient ticket capacity remaining (${Math.max(0, ticketType.capacity - ticketType.soldCount)} left).`,
        409,
        'SOLD_OUT'
      );
    }
    ticketType.soldCount += input.quantity;
    ticketType.remaining = Math.max(0, ticketType.capacity - ticketType.soldCount);

    const nowMs = options?.nowMs ?? Date.now();
    const isEarlyBird =
      Boolean(ticketType.earlyBirdUntil) && Date.parse(ticketType.earlyBirdUntil!) > nowMs;

    const unitPrice =
      input.currency === 'INR'
        ? isEarlyBird && ticketType.earlyBirdPriceInr !== undefined
          ? ticketType.earlyBirdPriceInr
          : ticketType.priceInr
        : isEarlyBird && ticketType.earlyBirdPriceUsd !== undefined
          ? ticketType.earlyBirdPriceUsd
          : ticketType.priceUsd;

    const taxableTotal = Math.round(unitPrice * input.quantity * 100) / 100;
    const totalTax = calculateGstBreakdown({
      taxableAmount: taxableTotal,
      buyerCountry: input.buyerCountry,
      buyerStateCode: input.buyerStateCode,
      buyerGstin: input.buyerGstin,
      sacCode: '998596'
    });

    const perTicketTax = calculateGstBreakdown({
      taxableAmount: unitPrice,
      buyerCountry: input.buyerCountry,
      buyerStateCode: input.buyerStateCode,
      buyerGstin: input.buyerGstin,
      sacCode: '998596'
    });

    const orderId = `ord_tkt_${ticketType.eventId.slice(0, 8)}_${Date.now()}_${randomBytes(3).toString('hex')}`;
    const appBase = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    let checkoutSession: CheckoutSessionResponse;
    try {
      checkoutSession = await this.paymentEngine.createCheckout({
        orderId,
        userId: options?.buyerUserId ?? `guest:${input.attendeeEmail}`,
        amount: totalTax.totalInvoiceAmount,
        currency: input.currency,
        description: `${input.quantity}x ${ticketType.name} (Event ${ticketType.eventId})`,
        customerName: input.attendeeName,
        customerEmail: input.attendeeEmail,
        customerPhone: input.attendeePhone,
        redirectUrl:
          input.redirectUrl ?? `${appBase}/events/${encodeURIComponent(ticketType.eventId)}/tickets?orderId=${encodeURIComponent(orderId)}`
      });
    } catch (err) {
      // Roll back reserved seats if payment checkout fails
      ticketType.soldCount = Math.max(0, ticketType.soldCount - input.quantity);
      ticketType.remaining = Math.max(0, ticketType.capacity - ticketType.soldCount);
      throw err;
    }

    const nowIso = new Date(nowMs).toISOString();
    const created: IssuedEventTicket[] = [];
    for (let i = 0; i < input.quantity; i++) {
      this.ticketCounter += 1;
      const id = randomUUID();
      const ticket: IssuedEventTicket = {
        id,
        ticketCode: `WAIMS-TKT-${String(this.ticketCounter).padStart(5, '0')}`,
        eventId: ticketType.eventId,
        ticketTypeId: ticketType.id,
        ticketTypeName: ticketType.name,
        buyerUserId: options?.buyerUserId ?? null,
        attendeeName: input.attendeeName,
        attendeeEmail: input.attendeeEmail,
        attendeePhone: input.attendeePhone,
        currency: input.currency,
        unitPrice,
        tax: { ...perTicketTax },
        paymentOrderId: orderId,
        checkoutUrl: checkoutSession.checkoutUrl,
        status: unitPrice === 0 ? 'issued' : 'pending_payment',
        qrToken: unitPrice === 0 ? signQrTicketToken(id, ticketType.eventId) : null,
        checkedInAt: null,
        checkedInBy: null,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      this.tickets.set(id, ticket);
      created.push({ ...ticket, tax: { ...ticket.tax } });
    }

    this.auditStore.append({
      actorId: options?.buyerUserId,
      action: 'ticket_purchased',
      entityType: 'event_ticket_order',
      entityId: orderId,
      metadata: {
        eventId: ticketType.eventId,
        ticketTypeId: ticketType.id,
        quantity: input.quantity,
        totalAmount: totalTax.totalInvoiceAmount,
        currency: input.currency
      },
      ipAddress: options?.ipAddress
    });

    if (unitPrice === 0) {
      await NotificationService.notify({
        userId: options?.buyerUserId ?? input.attendeeEmail,
        userEmail: input.attendeeEmail,
        userName: input.attendeeName,
        event: 'commerce.order_paid',
        category: 'commerce',
        title: `Your WAIMS Event Ticket (${created[0].ticketCode})`,
        message: `Your complimentary ticket for ${ticketType.name} is confirmed. Present your QR token at check-in.`,
        channels: ['email', 'in_app']
      });
    }

    return { tickets: created, checkoutSession, orderId };
  }

  /**
   * Activates signed QR tokens once payment for an order is confirmed.
   */
  public async confirmOrderPayment(orderId: string, nowMs = Date.now()): Promise<IssuedEventTicket[]> {
    const matching = Array.from(this.tickets.values()).filter((t) => t.paymentOrderId === orderId);
    if (matching.length === 0) {
      throw new AppError(`No tickets found for order '${orderId}'.`, 404, 'ORDER_NOT_FOUND');
    }

    const nowIso = new Date(nowMs).toISOString();
    const updated: IssuedEventTicket[] = [];
    for (const ticket of matching) {
      if (ticket.status === 'pending_payment') {
        ticket.status = 'issued';
        ticket.qrToken = signQrTicketToken(ticket.id, ticket.eventId);
        ticket.updatedAt = nowIso;
      }
      updated.push({ ...ticket, tax: { ...ticket.tax } });
    }

    const first = updated[0];
    await NotificationService.notify({
      userId: first.buyerUserId ?? first.attendeeEmail,
      userEmail: first.attendeeEmail,
      userName: first.attendeeName,
      event: 'commerce.order_paid',
      category: 'commerce',
      title: `WAIMS Event Tickets Confirmed (${updated.map((t) => t.ticketCode).join(', ')})`,
      message: `Your payment for ${updated.length}x ${first.ticketTypeName} is confirmed. Signed QR passes are attached.`,
      channels: ['email', 'in_app']
    });

    return updated;
  }

  public getTicket(actor: TicketingActor, ticketId: string): IssuedEventTicket {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) {
      throw new AppError(`Ticket '${ticketId}' not found.`, 404, 'TICKET_NOT_FOUND');
    }
    const isOwner =
      ticket.buyerUserId === actor.id ||
      (actor.email && ticket.attendeeEmail.toLowerCase() === actor.email.toLowerCase());
    if (!isOwner && !isCheckInStaff(actor.role)) {
      throw new AppError('You do not have permission to view this ticket.', 403, 'FORBIDDEN');
    }
    return { ...ticket, tax: { ...ticket.tax } };
  }

  /**
   * Staff-only one-time QR check-in (OWASP A01 + A08).
   */
  public checkInTicket(
    actor: TicketingActor,
    rawInput: CheckInTicketRequest,
    meta?: { ipAddress?: string; nowMs?: number }
  ): IssuedEventTicket {
    if (!isCheckInStaff(actor.role)) {
      throw new AppError('Only event check-in staff can scan and check in tickets.', 403, 'FORBIDDEN');
    }

    const parsed = CheckInTicketRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError('Invalid QR token payload.', 400, 'VALIDATION_ERROR');
    }

    const verified = verifyQrTicketToken(parsed.data.qrToken);
    if (!verified.valid || !verified.ticketId) {
      throw new AppError('Invalid or tampered QR ticket signature.', 400, 'INVALID_QR_TOKEN');
    }

    const ticket = this.tickets.get(verified.ticketId);
    if (!ticket || ticket.qrToken !== parsed.data.qrToken) {
      throw new AppError('Ticket not found or QR token mismatch.', 404, 'TICKET_NOT_FOUND');
    }

    if (ticket.status === 'checked_in') {
      throw new AppError(
        `Ticket ${ticket.ticketCode} was already checked in at ${ticket.checkedInAt}.`,
        409,
        'TICKET_ALREADY_USED'
      );
    }
    if (ticket.status !== 'issued') {
      throw new AppError(
        `Ticket ${ticket.ticketCode} is not valid for entry (status: ${ticket.status}).`,
        409,
        'TICKET_NOT_ISSUED'
      );
    }

    const nowIso = new Date(meta?.nowMs ?? Date.now()).toISOString();
    ticket.status = 'checked_in';
    ticket.checkedInAt = nowIso;
    ticket.checkedInBy = actor.id;
    ticket.updatedAt = nowIso;

    this.auditStore.append({
      actorId: actor.id,
      action: 'ticket_checked_in',
      entityType: 'event_ticket',
      entityId: ticket.id,
      metadata: {
        ticketCode: ticket.ticketCode,
        eventId: ticket.eventId,
        attendeeEmail: ticket.attendeeEmail
      },
      ipAddress: meta?.ipAddress
    });

    return { ...ticket, tax: { ...ticket.tax } };
  }
}

export const defaultEventTicketingEngine = new EventTicketingEngine();
