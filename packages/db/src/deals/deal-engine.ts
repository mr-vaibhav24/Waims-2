import { randomUUID } from 'node:crypto';
import {
  AcceptDealQuoteRequestSchema,
  AppError,
  CreateDealQuoteRequestSchema,
  CreateDealRequestSchema,
  UpdateDealRequestSchema,
  type AcceptDealQuoteRequest,
  type CheckoutSessionResponse,
  type CreateDealQuoteRequest,
  type CreateDealRequest,
  type DealBoardColumn,
  type DealPipelineBoard,
  type DealQuote,
  type DealQuoteLineItem,
  type DealRecord,
  type DealServiceType,
  type DealStage,
  type UpdateDealRequest,
  type UserRole
} from '@waims/types';
import { defaultAuditStore, type InMemoryAuditStore } from '../audit';
import { calculateGstBreakdown } from '../commerce/tax';
import { NotificationService } from '../notifications/service';
import { defaultPaymentEngine, type PaymentEngine, type StoredOrder } from '../payments/index';

export interface DealActor {
  id: string;
  role: UserRole;
  email?: string;
  name?: string;
}

const ORDERED_STAGES: DealStage[] = [
  'request',
  'consultation',
  'quote',
  'won',
  'lost',
  'delivery',
  'closed'
];

const ALLOWED_STAGE_TRANSITIONS: Record<DealStage, DealStage[]> = {
  request: ['consultation', 'quote', 'lost'],
  consultation: ['quote', 'lost'],
  quote: ['consultation', 'won', 'lost'],
  won: ['delivery', 'closed'],
  delivery: ['closed'],
  lost: [],
  closed: []
};

const STAGE_EMAIL_LABELS: Record<DealStage, string> = {
  request: 'Service Request Received',
  consultation: 'Consultation Scheduled',
  quote: 'Quotation Ready for Review',
  won: 'Quote Accepted — Payment Order Created',
  lost: 'Service Request Closed',
  delivery: 'Work In Progress / Delivery Started',
  closed: 'Service Completed & Closed'
};

function isAdminRole(role: UserRole): boolean {
  return role === 'admin' || role === 'super_admin';
}

function isConsultantRole(role: UserRole): boolean {
  return (
    role === 'proofreader' ||
    role === 'qrate_assessor' ||
    role === 'broadcast_media' ||
    role === 'institution_admin'
  );
}

function defaultSacForService(serviceType: DealServiceType): string {
  return serviceType === 'website_development' ? '998314' : '998431';
}

function cloneDeal(deal: DealRecord): DealRecord {
  return {
    ...deal,
    quotes: deal.quotes.map((q) => ({
      ...q,
      items: q.items.map((item) => ({ ...item })),
      tax: { ...q.tax }
    })),
    stageHistory: deal.stageHistory.map((h) => ({ ...h }))
  };
}

export interface DealMutationMeta {
  ipAddress?: string;
  nowMs?: number;
}

/**
 * Self-contained Deal Pipeline / CRM-lite Engine (P6-T03).
 * Starts completely empty (no fabricated deals).
 */
export class DealPipelineEngine {
  private deals: Map<string, DealRecord> = new Map();
  private bookingIndex: Map<string, string> = new Map();
  private dealCounter = 0;
  private quoteCounter = 0;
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
    this.deals.clear();
    this.bookingIndex.clear();
    this.dealCounter = 0;
    this.quoteCounter = 0;
  }

  private canReadDeal(actor: DealActor, deal: DealRecord): boolean {
    if (isAdminRole(actor.role)) return true;
    if (deal.assignedConsultantId && deal.assignedConsultantId === actor.id) return true;
    if (deal.customerId === actor.id) return true;
    return false;
  }

  private canManageDeal(actor: DealActor, deal: DealRecord): boolean {
    if (isAdminRole(actor.role)) return true;
    if (isConsultantRole(actor.role) && deal.assignedConsultantId === actor.id) return true;
    return false;
  }

  private getDealOrThrow(dealId: string): DealRecord {
    const deal = this.deals.get(dealId);
    if (!deal) {
      throw new AppError(`Deal '${dealId}' not found.`, 404, 'DEAL_NOT_FOUND');
    }
    return deal;
  }

  private async sendStageNotification(
    deal: DealRecord,
    title: string,
    message: string,
    actionUrl?: string
  ): Promise<void> {
    await NotificationService.notify({
      userId: deal.customerId,
      userEmail: deal.customerEmail,
      userName: deal.customerName,
      event: deal.stage === 'won' ? 'commerce.order_paid' : 'editorial.status_changed',
      category: deal.stage === 'won' ? 'commerce' : 'editorial',
      title,
      message,
      actionUrl: actionUrl ?? `/services/deals/${deal.id}`,
      actionLabel: 'View deal status',
      channels: ['email', 'in_app']
    });
  }

  public async createDeal(
    actor: DealActor,
    rawInput: CreateDealRequest,
    meta?: DealMutationMeta
  ): Promise<DealRecord> {
    const parsed = CreateDealRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }

    const input = parsed.data;

    // Booking link idempotency / uniqueness
    if (input.bookingId) {
      const existingId = this.bookingIndex.get(input.bookingId);
      if (existingId) {
        const existing = this.deals.get(existingId);
        if (existing) {
          if (!this.canReadDeal(actor, existing)) {
            throw new AppError(
              'This booking is already linked to another deal.',
              409,
              'BOOKING_ALREADY_LINKED'
            );
          }
          return cloneDeal(existing);
        }
      }
    }

    const actorIsAdmin = isAdminRole(actor.role);
    const actorIsConsultant = isConsultantRole(actor.role);

    const customerId =
      actorIsAdmin || actorIsConsultant ? (input.customerId ?? actor.id) : actor.id;
    const customerEmail =
      actorIsAdmin || actorIsConsultant
        ? (input.customerEmail ?? actor.email)
        : (actor.email ?? input.customerEmail);
    const customerName =
      actorIsAdmin || actorIsConsultant
        ? (input.customerName ?? actor.name ?? 'WAIMS Customer')
        : (actor.name ?? input.customerName ?? 'WAIMS Customer');

    if (!customerEmail) {
      throw new AppError('Customer email is required to create a deal.', 400, 'CUSTOMER_EMAIL_REQUIRED');
    }

    // Consultants can only assign to themselves on creation; non-staff cannot self-assign consultants
    let assignedConsultantId: string | null = null;
    if (actorIsAdmin) {
      assignedConsultantId = input.assignedConsultantId ?? null;
    } else if (actorIsConsultant) {
      assignedConsultantId = actor.id;
    }

    const nowIso = new Date(meta?.nowMs ?? Date.now()).toISOString();
    this.dealCounter += 1;
    const dealNumber = `WAIMS-DEAL-${String(this.dealCounter).padStart(4, '0')}`;
    const initialStage: DealStage = input.bookingId ? 'consultation' : 'request';

    const deal: DealRecord = {
      id: randomUUID(),
      dealNumber,
      title: input.title,
      serviceType: input.serviceType,
      stage: initialStage,
      customerId,
      customerName,
      customerEmail,
      customerPhone: input.customerPhone,
      organizationName: input.organizationName,
      buyerCountry: input.buyerCountry,
      buyerStateCode: input.buyerStateCode,
      buyerGstin: input.buyerGstin,
      assignedConsultantId,
      bookingId: input.bookingId ?? null,
      requirements: input.requirements,
      estimatedBudgetInr: input.estimatedBudgetInr ?? null,
      activeQuoteId: null,
      quotes: [],
      paymentOrderId: null,
      checkoutUrl: null,
      expectedDeliveryDate: null,
      lostReason: null,
      stageHistory: [
        {
          from: null,
          to: initialStage,
          actorId: actor.id,
          reason: input.bookingId ? `Linked booking ${input.bookingId}` : 'Initial service request',
          changedAt: nowIso
        }
      ],
      createdAt: nowIso,
      updatedAt: nowIso
    };

    this.deals.set(deal.id, deal);
    if (deal.bookingId) {
      this.bookingIndex.set(deal.bookingId, deal.id);
    }

    this.auditStore.append({
      actorId: actor.id,
      action: 'deal_created',
      entityType: 'deal',
      entityId: deal.id,
      metadata: {
        dealNumber: deal.dealNumber,
        serviceType: deal.serviceType,
        stage: deal.stage,
        bookingId: deal.bookingId,
        assignedConsultantId: deal.assignedConsultantId
      },
      ipAddress: meta?.ipAddress
    });

    await this.sendStageNotification(
      deal,
      `${STAGE_EMAIL_LABELS[deal.stage]} (${deal.dealNumber})`,
      `We have registered your ${deal.serviceType.replace(/_/g, ' ')} request "${deal.title}" under reference ${deal.dealNumber}.`
    );

    return cloneDeal(deal);
  }

  public getDeal(actor: DealActor, dealId: string): DealRecord {
    const deal = this.getDealOrThrow(dealId);
    if (!this.canReadDeal(actor, deal)) {
      throw new AppError('You do not have permission to view this deal.', 403, 'FORBIDDEN');
    }
    return cloneDeal(deal);
  }

  public findDealByBookingId(actor: DealActor, bookingId: string): DealRecord | null {
    const dealId = this.bookingIndex.get(bookingId);
    if (!dealId) return null;
    const deal = this.deals.get(dealId);
    if (!deal || !this.canReadDeal(actor, deal)) return null;
    return cloneDeal(deal);
  }

  public listDeals(
    actor: DealActor,
    filter?: { stage?: DealStage; serviceType?: DealServiceType; assignedConsultantId?: string }
  ): DealRecord[] {
    const visible = Array.from(this.deals.values()).filter((deal) => {
      if (!this.canReadDeal(actor, deal)) return false;
      if (filter?.stage && deal.stage !== filter.stage) return false;
      if (filter?.serviceType && deal.serviceType !== filter.serviceType) return false;
      if (filter?.assignedConsultantId && deal.assignedConsultantId !== filter.assignedConsultantId) {
        return false;
      }
      return true;
    });

    return visible
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
      .map(cloneDeal);
  }

  public getBoard(actor: DealActor): DealPipelineBoard {
    const visible = this.listDeals(actor);
    const byStage = new Map<DealStage, DealRecord[]>();
    for (const stage of ORDERED_STAGES) {
      byStage.set(stage, []);
    }
    for (const deal of visible) {
      byStage.get(deal.stage)?.push(deal);
    }

    let totalPipelineValue = 0;
    let wonValue = 0;

    const columns: DealBoardColumn[] = ORDERED_STAGES.map((stage) => {
      const stageDeals = byStage.get(stage) ?? [];
      let totalQuotedAmount = 0;
      for (const deal of stageDeals) {
        const activeQuote = deal.quotes.find((q) => q.id === deal.activeQuoteId);
        const dealAmount = activeQuote ? activeQuote.tax.totalInvoiceAmount : (deal.estimatedBudgetInr ?? 0);
        totalQuotedAmount = Math.round((totalQuotedAmount + dealAmount) * 100) / 100;
      }
      if (stage !== 'lost') {
        totalPipelineValue = Math.round((totalPipelineValue + totalQuotedAmount) * 100) / 100;
      }
      if (stage === 'won' || stage === 'delivery' || stage === 'closed') {
        wonValue = Math.round((wonValue + totalQuotedAmount) * 100) / 100;
      }
      return {
        stage,
        count: stageDeals.length,
        totalQuotedAmount,
        deals: stageDeals
      };
    });

    return {
      totalDeals: visible.length,
      totalPipelineValue,
      wonValue,
      columns
    };
  }

  public async createQuote(
    actor: DealActor,
    dealId: string,
    rawInput: CreateDealQuoteRequest,
    meta?: DealMutationMeta
  ): Promise<{ deal: DealRecord; quote: DealQuote }> {
    const deal = this.getDealOrThrow(dealId);
    if (!this.canManageDeal(actor, deal)) {
      throw new AppError('Only admins or the assigned consultant can issue a quote.', 403, 'FORBIDDEN');
    }

    if (deal.stage === 'won' || deal.stage === 'delivery' || deal.stage === 'closed' || deal.stage === 'lost') {
      throw new AppError(
        `Cannot issue a new quote when deal is in '${deal.stage}' stage.`,
        409,
        'INVALID_STAGE_FOR_QUOTE'
      );
    }

    const parsed = CreateDealQuoteRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }

    const input = parsed.data;
    const nowMs = meta?.nowMs ?? Date.now();
    const validUntilMs = Date.parse(input.validUntil);
    if (Number.isNaN(validUntilMs) || validUntilMs <= nowMs) {
      throw new AppError('Quote validUntil must be a future timestamp.', 400, 'INVALID_VALID_UNTIL');
    }

    const defaultSac = defaultSacForService(deal.serviceType);
    const items: DealQuoteLineItem[] = input.items.map((raw) => {
      const gross = Math.round(raw.quantity * raw.unitPrice * 100) / 100;
      if (raw.discountAmount > gross) {
        throw new AppError(
          `Discount (${raw.discountAmount}) cannot exceed line total (${gross}) for "${raw.description}".`,
          400,
          'INVALID_DISCOUNT'
        );
      }
      const taxableAmount = Math.round((gross - raw.discountAmount) * 100) / 100;
      return {
        description: raw.description,
        sacCode: raw.sacCode ?? defaultSac,
        quantity: raw.quantity,
        unitPrice: raw.unitPrice,
        discountAmount: raw.discountAmount,
        taxableAmount
      };
    });

    const subtotal = Math.round(items.reduce((sum, i) => sum + i.taxableAmount, 0) * 100) / 100;
    const tax = calculateGstBreakdown({
      taxableAmount: subtotal,
      buyerCountry: input.buyerCountry ?? deal.buyerCountry,
      buyerStateCode: input.buyerStateCode ?? deal.buyerStateCode,
      buyerGstin: input.buyerGstin ?? deal.buyerGstin,
      sacCode: items[0]?.sacCode ?? defaultSac
    });

    // Mark prior sent quotes as superseded
    for (const prev of deal.quotes) {
      if (prev.status === 'sent' || prev.status === 'draft') {
        prev.status = 'superseded';
      }
    }

    this.quoteCounter += 1;
    const nowIso = new Date(nowMs).toISOString();
    const quote: DealQuote = {
      id: randomUUID(),
      quoteNumber: `WAIMS-QT-${String(this.quoteCounter).padStart(4, '0')}`,
      dealId: deal.id,
      version: deal.quotes.length + 1,
      currency: input.currency,
      items,
      tax,
      validUntil: input.validUntil,
      notes: input.notes,
      status: 'sent',
      createdBy: actor.id,
      createdAt: nowIso,
      acceptedAt: null
    };

    const prevStage = deal.stage;
    deal.quotes.push(quote);
    deal.activeQuoteId = quote.id;
    deal.stage = 'quote';
    deal.updatedAt = nowIso;
    if (prevStage !== 'quote') {
      deal.stageHistory.push({
        from: prevStage,
        to: 'quote',
        actorId: actor.id,
        reason: `Issued quote ${quote.quoteNumber}`,
        changedAt: nowIso
      });
    }

    this.auditStore.append({
      actorId: actor.id,
      action: 'deal_quote_created',
      entityType: 'deal',
      entityId: deal.id,
      metadata: {
        quoteId: quote.id,
        quoteNumber: quote.quoteNumber,
        currency: quote.currency,
        totalInvoiceAmount: quote.tax.totalInvoiceAmount,
        validUntil: quote.validUntil
      },
      ipAddress: meta?.ipAddress
    });

    if (prevStage !== 'quote') {
      this.auditStore.append({
        actorId: actor.id,
        action: 'deal_stage_changed',
        entityType: 'deal',
        entityId: deal.id,
        metadata: { from: prevStage, to: 'quote', quoteNumber: quote.quoteNumber },
        ipAddress: meta?.ipAddress
      });
    }

    await this.sendStageNotification(
      deal,
      `${STAGE_EMAIL_LABELS.quote} (${quote.quoteNumber})`,
      `Your quotation ${quote.quoteNumber} for "${deal.title}" is ready. Total (incl. GST): ${quote.currency} ${quote.tax.totalInvoiceAmount.toFixed(2)}. Valid until ${quote.validUntil}.`
    );

    return { deal: cloneDeal(deal), quote: { ...quote, items: quote.items.map((i) => ({ ...i })), tax: { ...quote.tax } } };
  }

  public async acceptQuoteAndWin(
    actor: DealActor,
    dealId: string,
    rawInput?: AcceptDealQuoteRequest,
    meta?: DealMutationMeta
  ): Promise<{
    deal: DealRecord;
    quote: DealQuote;
    checkoutSession: CheckoutSessionResponse;
    order: StoredOrder;
  }> {
    const deal = this.getDealOrThrow(dealId);
    const isOwnerCustomer = deal.customerId === actor.id;
    if (!isOwnerCustomer && !this.canManageDeal(actor, deal)) {
      throw new AppError('You do not have permission to accept this quote.', 403, 'FORBIDDEN');
    }

    if (deal.stage !== 'quote') {
      throw new AppError(
        `Quote acceptance requires deal to be in 'quote' stage (current: '${deal.stage}').`,
        409,
        'INVALID_STAGE_TRANSITION'
      );
    }

    const parsed = AcceptDealQuoteRequestSchema.safeParse(rawInput ?? {});
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }

    const targetQuoteId = parsed.data.quoteId ?? deal.activeQuoteId;
    const quote = deal.quotes.find((q) => q.id === targetQuoteId);
    if (!quote || quote.status !== 'sent') {
      throw new AppError('No active sent quote found for this deal.', 400, 'NO_ACTIVE_QUOTE');
    }

    const nowMs = meta?.nowMs ?? Date.now();
    if (Date.parse(quote.validUntil) <= nowMs) {
      quote.status = 'expired';
      throw new AppError('This quote has expired. Please request a revised quote.', 400, 'QUOTE_EXPIRED');
    }

    const orderId = `ord_deal_${deal.dealNumber.toLowerCase()}_${Date.now()}`;
    const appBase = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const checkoutSession = await this.paymentEngine.createCheckout({
      orderId,
      userId: deal.customerId,
      amount: quote.tax.totalInvoiceAmount,
      currency: quote.currency,
      description: `${deal.dealNumber} — ${deal.title} (${quote.quoteNumber})`,
      customerName: deal.customerName,
      customerEmail: deal.customerEmail,
      customerPhone: deal.customerPhone,
      redirectUrl: parsed.data.redirectUrl ?? `${appBase}/checkout/success?orderId=${encodeURIComponent(orderId)}`
    });

    const order = this.paymentEngine.getOrder(orderId);
    if (!order) {
      throw new AppError('Failed to persist payment order for won deal.', 500, 'ORDER_CREATION_FAILED');
    }

    const nowIso = new Date(nowMs).toISOString();
    quote.status = 'accepted';
    quote.acceptedAt = nowIso;
    deal.activeQuoteId = quote.id;
    deal.stage = 'won';
    deal.paymentOrderId = orderId;
    deal.checkoutUrl = checkoutSession.checkoutUrl;
    deal.updatedAt = nowIso;
    deal.stageHistory.push({
      from: 'quote',
      to: 'won',
      actorId: actor.id,
      reason: `Quote ${quote.quoteNumber} accepted; order ${orderId} created`,
      changedAt: nowIso
    });

    this.auditStore.append({
      actorId: actor.id,
      action: 'deal_stage_changed',
      entityType: 'deal',
      entityId: deal.id,
      metadata: { from: 'quote', to: 'won', quoteNumber: quote.quoteNumber },
      ipAddress: meta?.ipAddress
    });

    this.auditStore.append({
      actorId: actor.id,
      action: 'deal_won_order_created',
      entityType: 'deal',
      entityId: deal.id,
      metadata: {
        orderId,
        amount: quote.tax.totalInvoiceAmount,
        currency: quote.currency,
        provider: checkoutSession.provider
      },
      ipAddress: meta?.ipAddress
    });

    await this.sendStageNotification(
      deal,
      `${STAGE_EMAIL_LABELS.won} (${deal.dealNumber})`,
      `Thank you for accepting quote ${quote.quoteNumber}. Payment order ${orderId} (${quote.currency} ${quote.tax.totalInvoiceAmount.toFixed(2)}) is ready for checkout.`,
      checkoutSession.checkoutUrl
    );

    return {
      deal: cloneDeal(deal),
      quote: { ...quote, items: quote.items.map((i) => ({ ...i })), tax: { ...quote.tax } },
      checkoutSession,
      order: { ...order }
    };
  }

  public async updateDeal(
    actor: DealActor,
    dealId: string,
    rawInput: UpdateDealRequest,
    meta?: DealMutationMeta
  ): Promise<DealRecord> {
    const deal = this.getDealOrThrow(dealId);
    if (!this.canManageDeal(actor, deal)) {
      throw new AppError(
        'Only admins or the assigned consultant can update this deal.',
        403,
        'FORBIDDEN'
      );
    }

    const parsed = UpdateDealRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues.map((i) => i.message).join('; '),
        400,
        'VALIDATION_ERROR'
      );
    }

    const input = parsed.data;
    const nowMs = meta?.nowMs ?? Date.now();
    const nowIso = new Date(nowMs).toISOString();

    // Consultant assignment is admin-only
    if (input.assignedConsultantId !== undefined && input.assignedConsultantId !== deal.assignedConsultantId) {
      if (!isAdminRole(actor.role)) {
        throw new AppError(
          'Only admins can assign or reassign consultants on a deal.',
          403,
          'ADMIN_ONLY_ASSIGNMENT'
        );
      }
      const prevConsultant = deal.assignedConsultantId;
      deal.assignedConsultantId = input.assignedConsultantId;
      this.auditStore.append({
        actorId: actor.id,
        action: 'deal_assigned',
        entityType: 'deal',
        entityId: deal.id,
        metadata: { from: prevConsultant, to: deal.assignedConsultantId },
        ipAddress: meta?.ipAddress
      });
    }

    // Link booking
    if (input.bookingId !== undefined && input.bookingId !== deal.bookingId) {
      const existingForBooking = this.bookingIndex.get(input.bookingId);
      if (existingForBooking && existingForBooking !== deal.id) {
        throw new AppError('Booking is already linked to another deal.', 409, 'BOOKING_ALREADY_LINKED');
      }
      if (deal.bookingId) {
        this.bookingIndex.delete(deal.bookingId);
      }
      deal.bookingId = input.bookingId;
      this.bookingIndex.set(input.bookingId, deal.id);
    }

    if (input.expectedDeliveryDate !== undefined) {
      deal.expectedDeliveryDate = input.expectedDeliveryDate;
    }

    // Stage transition
    if (input.stage && input.stage !== deal.stage) {
      if (input.stage === 'won') {
        const res = await this.acceptQuoteAndWin(actor, deal.id, undefined, meta);
        return res.deal;
      }

      const allowed = ALLOWED_STAGE_TRANSITIONS[deal.stage];
      if (!allowed.includes(input.stage)) {
        throw new AppError(
          `Invalid stage transition from '${deal.stage}' to '${input.stage}'. Allowed: ${allowed.join(', ') || 'none'}.`,
          409,
          'INVALID_STAGE_TRANSITION'
        );
      }

      const prevStage = deal.stage;
      deal.stage = input.stage;
      if (input.stage === 'lost') {
        deal.lostReason = input.lostReason ?? input.reason ?? 'Closed as lost';
      }
      deal.stageHistory.push({
        from: prevStage,
        to: input.stage,
        actorId: actor.id,
        reason: input.reason ?? input.lostReason,
        changedAt: nowIso
      });

      this.auditStore.append({
        actorId: actor.id,
        action: 'deal_stage_changed',
        entityType: 'deal',
        entityId: deal.id,
        metadata: {
          from: prevStage,
          to: input.stage,
          reason: input.reason ?? input.lostReason
        },
        ipAddress: meta?.ipAddress
      });

      await this.sendStageNotification(
        deal,
        `${STAGE_EMAIL_LABELS[input.stage]} (${deal.dealNumber})`,
        `Your service deal "${deal.title}" (${deal.dealNumber}) has moved from ${prevStage} to ${input.stage}.${input.reason ? ` Note: ${input.reason}` : ''}`
      );
    }

    deal.updatedAt = nowIso;
    return cloneDeal(deal);
  }
}

export const defaultDealPipelineEngine = new DealPipelineEngine();
