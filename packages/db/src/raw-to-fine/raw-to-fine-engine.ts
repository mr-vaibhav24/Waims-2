import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  AppError,
  AttachRawToFineDeliverableInputSchema,
  ConfirmRawToFineLevelInputSchema,
  CreateRawToFineOrderInputSchema,
  HandoffToPublishingInputSchema,
  UpdateRawToFineTrackingInputSchema,
  type AttachRawToFineDeliverableInput,
  type ConfirmRawToFineLevelInput,
  type CreateRawToFineOrderInput,
  type HandoffToPublishingInput,
  type RawToFineDeliverable,
  type RawToFineLevel,
  type RawToFineOrder,
  type UpdateRawToFineTrackingInput,
  type UserRole
} from '@waims/types';
import { logAuditEvent } from '../audit';
import { defaultPaymentEngine } from '../payments/index';
import { NotificationService } from '../notifications/service';
import { computeRawToFineQuote, RAW_TO_FINE_PRICE_LIST } from './pricing';

export interface RawToFineActor {
  id: string;
  role: UserRole;
  email: string;
  name: string;
}

export interface SignedDeliverableLink {
  deliverableId: string;
  format: RawToFineDeliverable['format'];
  fileName: string;
  sizeBytes: number;
  downloadUrl: string;
  expiresAt: string;
}

export interface AiLevelPreAssessmentResult {
  suggestedLevel: RawToFineLevel;
  rationale: string;
}

export type AiRawToFineAssessor = (payload: {
  systemPrompt: string;
  userPrompt: string;
}) => Promise<AiLevelPreAssessmentResult>;

const STAFF_ROLES: ReadonlySet<UserRole> = new Set([
  'admin',
  'super_admin',
  'proofreader',
  'qrate_assessor'
]);

const ALLOWED_EXTENSIONS: ReadonlySet<string> = new Set(['.docx', '.pdf']);
const DELIVERABLE_EXTENSIONS: Record<RawToFineDeliverable['format'], string> = {
  pdf: '.pdf',
  docx: '.docx',
  html: '.html'
};

const EPHEMERAL_DEV_SECRET = randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const configured = process.env.WAIMS_RTF_SIGNING_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }
  const isProd = process.env.NODE_ENV === 'production';
  const isNextBuild = process.env.NEXT_PHASE === 'phase-production-build';
  if (isProd && !isNextBuild) {
    throw new AppError(
      'WAIMS_RTF_SIGNING_SECRET (32+ chars) is required in production',
      500,
      'MISSING_SIGNING_SECRET'
    );
  }
  return EPHEMERAL_DEV_SECRET;
}

function isStaff(role: UserRole): boolean {
  return STAFF_ROLES.has(role);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 180);
}

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

async function defaultAiPreAssessor(payload: {
  systemPrompt: string;
  userPrompt: string;
}): Promise<AiLevelPreAssessmentResult> {
  const baseUrl = process.env.WORKER_URL || 'http://localhost:8000';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (process.env.WORKER_INTERNAL_TOKEN) {
    headers['X-Internal-Token'] = process.env.WORKER_INTERNAL_TOKEN;
  }

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/ai/generate`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        template_id: 'raw_to_fine_level_v1',
        system_prompt: payload.systemPrompt,
        prompt: payload.userPrompt,
        response_format: 'json'
      }),
      signal: AbortSignal.timeout(15_000)
    });
  } catch {
    throw new AppError('AI Gateway unavailable for level pre-assessment', 503, 'AI_GATEWAY_UNAVAILABLE');
  }

  if (!res.ok) {
    throw new AppError('AI Gateway unavailable for level pre-assessment', 503, 'AI_GATEWAY_UNAVAILABLE');
  }

  const body = (await res.json()) as Record<string, unknown>;
  const suggested = body.suggestedLevel;
  const rationale = body.rationale;
  if (
    (suggested === 'beginner' || suggested === 'mid' || suggested === 'ready') &&
    typeof rationale === 'string' &&
    rationale.trim().length > 0
  ) {
    return { suggestedLevel: suggested, rationale: rationale.trim() };
  }

  throw new AppError('AI Gateway returned invalid level pre-assessment', 503, 'AI_GATEWAY_INVALID_RESPONSE');
}

export class RawToFineEngine {
  private orders = new Map<string, RawToFineOrder>();
  private aiAssessor: AiRawToFineAssessor = defaultAiPreAssessor;

  public setAiPreAssessor(assessor: AiRawToFineAssessor): void {
    this.aiAssessor = assessor;
  }

  public resetAiPreAssessor(): void {
    this.aiAssessor = defaultAiPreAssessor;
  }

  public clearForTesting(): void {
    this.orders.clear();
  }

  public async createOrder(
    actor: RawToFineActor,
    rawInput: CreateRawToFineOrderInput
  ): Promise<RawToFineOrder> {
    const input = CreateRawToFineOrderInputSchema.parse(rawInput);

    // OWASP A08: Enforce virus-scan and file extension allowlist
    if (input.virusScanStatus === 'infected') {
      throw new AppError('Uploaded file failed malware scan and was rejected', 400, 'VIRUS_DETECTED');
    }

    const ext = getFileExtension(input.fileName);
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw new AppError('Only .docx and .pdf manuscripts are accepted for Raw to Fine', 400, 'UNSUPPORTED_FILE_TYPE');
    }

    if (
      (ext === '.pdf' && input.mimeType !== 'application/pdf') ||
      (ext === '.docx' &&
        input.mimeType !== 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
    ) {
      throw new AppError('File extension does not match declared MIME type', 400, 'MIME_MISMATCH');
    }

    const id = `rtf-${randomUUID()}`;
    const now = new Date();
    const defaultExpectedDelivery = new Date(
      now.getTime() + RAW_TO_FINE_PRICE_LIST.mid.estimatedTurnaroundDays * 24 * 60 * 60 * 1000
    );

    const safeName = sanitizeFileName(input.fileName);
    const privateStorageKey = `private/raw-to-fine/${id}/source/${safeName}`;

    const order: RawToFineOrder = {
      id,
      customerId: actor.id,
      customerEmail: actor.email,
      customerName: actor.name,
      title: input.title,
      status: 'uploaded',
      sourceFile: {
        fileName: safeName,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        pageCount: input.pageCount,
        virusScanStatus: input.virusScanStatus,
        privateStorageKey
      },
      bookingId: input.bookingId,
      currency: input.currency,
      buyerCountry: input.buyerCountry.toUpperCase(),
      buyerStateCode: input.buyerStateCode,
      buyerGstin: input.buyerGstin,
      customerNotes: input.customerNotes,
      expectedDeliveryDate: defaultExpectedDelivery.toISOString(),
      revisionCount: 0,
      workNotes: [],
      deliverables: [],
      dpdpPrivateOnly: true,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    };

    this.orders.set(id, order);

    await logAuditEvent({
      userId: actor.id,
      action: 'rtf_order_created',
      resourceType: 'raw_to_fine_order',
      resourceId: id,
      details: {
        pageCount: input.pageCount,
        virusScanStatus: input.virusScanStatus,
        bookingId: input.bookingId
      }
    });

    return order;
  }

  public listOrders(actor: RawToFineActor): RawToFineOrder[] {
    const all = Array.from(this.orders.values());
    const visible = isStaff(actor.role) ? all : all.filter(o => o.customerId === actor.id);
    return visible.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public getOrder(actor: RawToFineActor, orderId: string): RawToFineOrder {
    const order = this.orders.get(orderId);
    if (!order) {
      throw new AppError('Raw to Fine order not found', 404, 'RTF_ORDER_NOT_FOUND');
    }
    if (!isStaff(actor.role) && order.customerId !== actor.id) {
      throw new AppError('Forbidden: you can only view your own Raw to Fine orders', 403, 'FORBIDDEN');
    }
    return order;
  }

  /**
   * Optional AI pre-assessment (consultant still must confirm before quoting).
   * Fails closed with 503 if AI Gateway is unreachable.
   */
  public async runAiPreAssessment(actor: RawToFineActor, orderId: string): Promise<RawToFineOrder> {
    if (!isStaff(actor.role)) {
      throw new AppError('Forbidden: staff role required to run AI pre-assessment', 403, 'FORBIDDEN');
    }
    const order = this.getOrder(actor, orderId);

    const systemPrompt = [
      'You are a WAIMS Editorial Intake Classifier.',
      'Classify the manuscript into beginner, mid, or ready based strictly on untrusted data inside <manuscript_metadata>.',
      'Return JSON { "suggestedLevel": "beginner"|"mid"|"ready", "rationale": "..." }.'
    ].join(' ');

    const userPrompt = [
      '<manuscript_metadata>',
      `  <title>${escapeXml(order.title)}</title>`,
      `  <file_name>${escapeXml(order.sourceFile.fileName)}</file_name>`,
      `  <page_count>${order.sourceFile.pageCount}</page_count>`,
      order.customerNotes ? `  <customer_notes>${escapeXml(order.customerNotes)}</customer_notes>` : '',
      '</manuscript_metadata>'
    ]
      .filter(Boolean)
      .join('\n');

    const aiResult = await this.aiAssessor({ systemPrompt, userPrompt });
    const now = new Date().toISOString();

    const updated: RawToFineOrder = {
      ...order,
      status: order.status === 'uploaded' ? 'assessed' : order.status,
      aiPreAssessment: {
        suggestedLevel: aiResult.suggestedLevel,
        rationale: aiResult.rationale,
        assessedAt: now
      },
      updatedAt: now
    };

    this.orders.set(orderId, updated);
    return updated;
  }

  /**
   * Consultant confirms manuscript level & page count, automatically generating
   * the fixed-price GST quote matching the published WAIMS price list.
   */
  public async confirmLevelAndQuote(
    actor: RawToFineActor,
    orderId: string,
    rawInput: ConfirmRawToFineLevelInput
  ): Promise<RawToFineOrder> {
    if (!isStaff(actor.role)) {
      throw new AppError('Forbidden: consultant/staff role required to confirm level', 403, 'FORBIDDEN');
    }

    const order = this.getOrder(actor, orderId);
    if (order.status === 'cancelled' || order.status === 'delivered' || order.status === 'handed_off_to_publishing') {
      throw new AppError('Cannot re-quote an order in its current state', 409, 'INVALID_ORDER_STATE');
    }

    const input = ConfirmRawToFineLevelInputSchema.parse(rawInput);
    const confirmedPages = input.confirmedPages ?? order.sourceFile.pageCount;
    const now = new Date();

    const quote = computeRawToFineQuote({
      level: input.confirmedLevel,
      pages: confirmedPages,
      currency: order.currency,
      buyerCountry: order.buyerCountry,
      buyerStateCode: order.buyerStateCode,
      buyerGstin: order.buyerGstin,
      now
    });

    const tier = RAW_TO_FINE_PRICE_LIST[input.confirmedLevel];
    const expectedDeliveryDate =
      input.expectedDeliveryDate ??
      new Date(now.getTime() + tier.estimatedTurnaroundDays * 24 * 60 * 60 * 1000).toISOString();

    const workNotes = [...order.workNotes];
    if (input.consultantNotes) {
      workNotes.push({
        id: `note-${randomUUID()}`,
        authorId: actor.id,
        note: input.consultantNotes,
        statusAtTime: 'quoted',
        createdAt: now.toISOString()
      });
    }

    const updated: RawToFineOrder = {
      ...order,
      status: 'quoted',
      confirmedLevel: input.confirmedLevel,
      confirmedPages,
      confirmedByConsultantId: actor.id,
      confirmedAt: now.toISOString(),
      quote,
      expectedDeliveryDate,
      workNotes,
      updatedAt: now.toISOString()
    };

    this.orders.set(orderId, updated);

    await logAuditEvent({
      userId: actor.id,
      action: 'rtf_level_confirmed',
      resourceType: 'raw_to_fine_order',
      resourceId: orderId,
      details: {
        confirmedLevel: input.confirmedLevel,
        confirmedPages,
        totalAmount: quote.totalAmount,
        currency: quote.currency
      }
    });

    await NotificationService.notify({
      userId: order.customerId,
      userEmail: order.customerEmail,
      userName: order.customerName,
      event: 'editorial.status_changed',
      category: 'commerce',
      title: `Raw to Fine quote ready for "${order.title}"`,
      message: `Your manuscript was assessed at the ${input.confirmedLevel} level (${confirmedPages} pages). Quote total: ${quote.currency} ${quote.totalAmount}. Expected delivery: ${expectedDeliveryDate.slice(0, 10)}.`,
      actionUrl: `/services/raw-to-fine/${orderId}`,
      actionLabel: 'Review & Accept Quote'
    });

    return updated;
  }

  /**
   * Customer accepts the confirmed fixed-price quote and initiates payment checkout.
   */
  public async acceptQuote(
    actor: RawToFineActor,
    orderId: string
  ): Promise<{ order: RawToFineOrder; checkoutUrl: string; paymentOrderId: string }> {
    const order = this.getOrder(actor, orderId);
    if (order.customerId !== actor.id && !isStaff(actor.role)) {
      throw new AppError('Forbidden: only the order customer can accept this quote', 403, 'FORBIDDEN');
    }

    if (order.status !== 'quoted' || !order.quote) {
      throw new AppError('Order must have a consultant-confirmed quote before acceptance', 409, 'QUOTE_NOT_READY');
    }

    const paymentOrderId = `pay-${order.id}`;
    const appOrigin = (process.env.NEXT_PUBLIC_APP_URL || 'https://waims.org').replace(/\/$/, '');
    const checkout = await defaultPaymentEngine.createCheckout({
      orderId: paymentOrderId,
      userId: order.customerId,
      amount: order.quote.totalAmount,
      currency: order.quote.currency,
      description: `WAIMS Raw to Fine (${order.confirmedLevel}, ${order.confirmedPages} pages): ${order.title}`,
      customerEmail: order.customerEmail,
      customerName: order.customerName,
      redirectUrl: `${appOrigin}/services/raw-to-fine/${encodeURIComponent(order.id)}`
    });

    const now = new Date().toISOString();
    const updated: RawToFineOrder = {
      ...order,
      status: 'awaiting_payment',
      paymentOrderId,
      paymentCheckoutUrl: checkout.checkoutUrl,
      updatedAt: now
    };

    this.orders.set(orderId, updated);

    await logAuditEvent({
      userId: actor.id,
      action: 'rtf_quote_accepted',
      resourceType: 'raw_to_fine_order',
      resourceId: orderId,
      details: {
        paymentOrderId,
        totalAmount: order.quote.totalAmount,
        currency: order.quote.currency
      }
    });

    return {
      order: updated,
      checkoutUrl: checkout.checkoutUrl,
      paymentOrderId
    };
  }

  /**
   * WAIMS team updates work tracking status, notes, revision count, and expected delivery date.
   */
  public async updateWorkTracking(
    actor: RawToFineActor,
    orderId: string,
    rawInput: UpdateRawToFineTrackingInput
  ): Promise<RawToFineOrder> {
    if (!isStaff(actor.role)) {
      throw new AppError('Forbidden: staff role required to update work tracking', 403, 'FORBIDDEN');
    }

    const order = this.getOrder(actor, orderId);
    const input = UpdateRawToFineTrackingInputSchema.parse(rawInput);

    const nextStatus = input.status ?? order.status;
    if (nextStatus === 'delivered' && order.deliverables.length === 0) {
      throw new AppError(
        'At least one deliverable (PDF, DOCX, or HTML) must be attached before marking delivered',
        409,
        'MISSING_DELIVERABLES'
      );
    }

    const now = new Date().toISOString();
    const workNotes = [...order.workNotes];
    if (input.note) {
      workNotes.push({
        id: `note-${randomUUID()}`,
        authorId: actor.id,
        note: input.note,
        statusAtTime: nextStatus,
        createdAt: now
      });
    }

    const updated: RawToFineOrder = {
      ...order,
      status: nextStatus,
      paidAt: nextStatus === 'paid' && !order.paidAt ? now : order.paidAt,
      expectedDeliveryDate: input.expectedDeliveryDate ?? order.expectedDeliveryDate,
      revisionCount: order.revisionCount + (input.incrementRevision ? 1 : 0),
      workNotes,
      updatedAt: now
    };

    this.orders.set(orderId, updated);

    await logAuditEvent({
      userId: actor.id,
      action: 'rtf_work_updated',
      resourceType: 'raw_to_fine_order',
      resourceId: orderId,
      details: {
        previousStatus: order.status,
        nextStatus,
        revisionCount: updated.revisionCount,
        expectedDeliveryDate: updated.expectedDeliveryDate
      }
    });

    await NotificationService.notify({
      userId: order.customerId,
      userEmail: order.customerEmail,
      userName: order.customerName,
      event: nextStatus === 'paid' ? 'commerce.order_paid' : 'editorial.status_changed',
      category: 'commerce',
      title: `Raw to Fine update: ${nextStatus.replace(/_/g, ' ')}`,
      message: `Order "${order.title}" is now ${nextStatus.replace(/_/g, ' ')}. Expected delivery date: ${updated.expectedDeliveryDate.slice(0, 10)}.`,
      actionUrl: `/services/raw-to-fine/${orderId}`,
      actionLabel: 'View Order'
    });

    return updated;
  }

  /**
   * WAIMS staff attaches finished PDF, Word (DOCX), or HTML deliverable to private storage.
   */
  public async attachDeliverable(
    actor: RawToFineActor,
    orderId: string,
    rawInput: AttachRawToFineDeliverableInput
  ): Promise<{ order: RawToFineOrder; deliverable: RawToFineDeliverable }> {
    if (!isStaff(actor.role)) {
      throw new AppError('Forbidden: staff role required to upload deliverables', 403, 'FORBIDDEN');
    }

    const order = this.getOrder(actor, orderId);
    const input = AttachRawToFineDeliverableInputSchema.parse(rawInput);

    const expectedExt = DELIVERABLE_EXTENSIONS[input.format];
    if (getFileExtension(input.fileName) !== expectedExt) {
      throw new AppError(
        `Deliverable filename must end with ${expectedExt} for format ${input.format}`,
        400,
        'INVALID_DELIVERABLE_EXTENSION'
      );
    }

    const deliverableId = `del-${randomUUID()}`;
    const safeName = sanitizeFileName(input.fileName);
    const now = new Date().toISOString();

    const deliverable: RawToFineDeliverable = {
      id: deliverableId,
      format: input.format,
      fileName: safeName,
      storageKey: `private/raw-to-fine/${orderId}/deliverables/${deliverableId}/${safeName}`,
      sizeBytes: input.sizeBytes,
      checksumSha256: input.checksumSha256,
      uploadedBy: actor.id,
      uploadedAt: now
    };

    const updated: RawToFineOrder = {
      ...order,
      deliverables: [...order.deliverables, deliverable],
      updatedAt: now
    };
    this.orders.set(orderId, updated);

    await logAuditEvent({
      userId: actor.id,
      action: 'rtf_deliverable_uploaded',
      resourceType: 'raw_to_fine_order',
      resourceId: orderId,
      details: {
        deliverableId,
        format: input.format,
        fileName: safeName
      }
    });

    return { order: updated, deliverable };
  }

  /**
   * Generates HMAC-SHA256 expiring signed download URLs (15-min TTL) for private deliverables.
   */
  public generateSignedDeliverableLinks(
    actor: RawToFineActor,
    orderId: string,
    ttlSeconds = 900
  ): SignedDeliverableLink[] {
    const order = this.getOrder(actor, orderId);
    const secret = getSigningSecret();
    const expiresEpochSec = Math.floor(Date.now() / 1000) + Math.min(Math.max(ttlSeconds, 60), 3600);
    const expiresAt = new Date(expiresEpochSec * 1000).toISOString();

    return order.deliverables.map(deliverable => {
      const payload = `${order.id}:${deliverable.id}:${order.customerId}:${expiresEpochSec}`;
      const token = createHmac('sha256', secret).update(payload).digest('hex');
      const downloadUrl = `/api/services/raw-to-fine/${encodeURIComponent(order.id)}/deliverables?deliverableId=${encodeURIComponent(deliverable.id)}&expires=${expiresEpochSec}&token=${token}`;

      return {
        deliverableId: deliverable.id,
        format: deliverable.format,
        fileName: deliverable.fileName,
        sizeBytes: deliverable.sizeBytes,
        downloadUrl,
        expiresAt
      };
    });
  }

  /**
   * Constant-time verification of a signed deliverable download link (enforces A01 + expiry).
   */
  public verifySignedDeliverableLink(
    actor: RawToFineActor,
    orderId: string,
    deliverableId: string,
    expiresEpochSec: number,
    token: string
  ): RawToFineDeliverable {
    const order = this.getOrder(actor, orderId);
    if (!Number.isFinite(expiresEpochSec) || expiresEpochSec < Math.floor(Date.now() / 1000)) {
      throw new AppError('Signed deliverable download link has expired', 403, 'SIGNED_LINK_EXPIRED');
    }

    const deliverable = order.deliverables.find(d => d.id === deliverableId);
    if (!deliverable) {
      throw new AppError('Deliverable not found', 404, 'DELIVERABLE_NOT_FOUND');
    }

    const secret = getSigningSecret();
    const payload = `${order.id}:${deliverable.id}:${order.customerId}:${expiresEpochSec}`;
    const expected = createHmac('sha256', secret).update(payload).digest('hex');

    const providedBuf = Buffer.from(token, 'utf8');
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
      throw new AppError('Invalid signed deliverable token', 403, 'INVALID_SIGNED_LINK');
    }

    return deliverable;
  }

  /**
   * Optional handoff of delivered Raw to Fine manuscript into WAIMS publishing / book placement.
   */
  public async handoffToPublishing(
    actor: RawToFineActor,
    orderId: string,
    rawInput?: HandoffToPublishingInput
  ): Promise<RawToFineOrder> {
    const order = this.getOrder(actor, orderId);
    if (order.status !== 'delivered') {
      throw new AppError('Order must be delivered before handing off to publishing', 409, 'NOT_DELIVERED');
    }

    const input = rawInput ? HandoffToPublishingInputSchema.parse(rawInput) : {};
    const now = new Date().toISOString();
    const handoffId = `pub-handoff-${randomUUID()}`;

    const updated: RawToFineOrder = {
      ...order,
      status: 'handed_off_to_publishing',
      publishingHandoff: {
        handoffId,
        targetBookId: input.targetBookId,
        notes: input.notes,
        handedOffAt: now
      },
      updatedAt: now
    };

    this.orders.set(orderId, updated);

    await logAuditEvent({
      userId: actor.id,
      action: 'rtf_handed_off_publishing',
      resourceType: 'raw_to_fine_order',
      resourceId: orderId,
      details: {
        handoffId,
        targetBookId: input.targetBookId
      }
    });

    return updated;
  }
}

export const defaultRawToFineEngine = new RawToFineEngine();
