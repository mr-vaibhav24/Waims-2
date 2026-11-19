import { defaultPaymentEngine } from '../payments/index';
import crypto from 'node:crypto';
import {
  AcceptPublishingAgreementSchema,
  BreachCancellationSchema,
  PublishNewAgreementSchema,
  PublishingCheckoutSchema,
  type AcceptPublishingAgreementInput,
  type AgreementAcceptanceRecord,
  type BreachCancellationInput,
  type PricingPlan,
  type PublishNewAgreementInput,
  type PublishingAgreementVersion,
  type PublishingCheckoutInput,
  type PublishingOrderRecord,
} from '@waims/types';
import { logAuditEvent } from '../audit';
import { DEFAULT_PRICING_PLANS } from '../commerce/plans';
import { defaultEditorialDeskEngine, type EditorialDeskEngine } from '../editorial-desk/engine';
import { NotificationService } from '../notifications';

export class PublishingAgreementError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'PublishingAgreementError';
    this.code = code;
    this.status = status;
  }
}

export interface SubmissionApprovalContext {
  submissionId: string;
  publicationId: string;
  authorId: string;
  title: string;
  approved: boolean;
}

function sha256(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

function createPlaceholderAgreement(): PublishingAgreementVersion {
  const bodyMarkdown = [
    '# WAIMS Publishing Agreement — PLACEHOLDER (NOT FOR PRODUCTION)',
    '',
    '> **NOT FOR PRODUCTION:** This placeholder wording is awaiting owner legal counsel review. Do not launch commercial publishing until replaced via `PUT /api/admin/publishing/agreement` with `legalStatus: "legal_approved"`.',
    '',
    '## 1. Copyright Retention',
    'Copyright in the Work remains solely with the Author. The Author grants WAIMS a non-exclusive publishing licence to produce, distribute, assign ISBN metadata, and host the Work in digital and print formats.',
    '',
    '## 2. Editorial Independence',
    'Payment purchases a publishing production package only. Payment never influences editorial acceptance or Qrate academic quality scores.',
    '',
    '## 3. Originality Warranty & Breach Cancellation',
    'The Author warrants that the Work is original and previously unpublished. If an originality or prior-publication breach is discovered after publication, WAIMS may hide the Work, revoke publication, and apply the refund terms under this Agreement.',
  ].join('\n');

  return {
    version: '0.1.0-placeholder',
    title: 'WAIMS Author Publishing Agreement (Placeholder — NOT FOR PRODUCTION)',
    plainSummary: [
      'NOT FOR PRODUCTION — awaiting final lawyer-reviewed agreement text from owner.',
      'Copyright stays 100% with the author; WAIMS receives a licence to publish and distribute.',
      'You pay for a publishing package only after editorial approval; payment never affects review or Qrate.',
      'Work must be original and unpublished; proven originality breach allows cancellation and takedown.',
    ],
    bodyMarkdown,
    sha256Checksum: sha256(bodyMarkdown),
    legalStatus: 'placeholder_not_for_production',
    isNotForProduction: true,
    effectiveFrom: '2026-11-21T00:00:00.000Z',
    updatedBy: 'system',
  };
}

export class PublishingAgreementStore {
  private readonly agreementVersions = new Map<string, PublishingAgreementVersion>();
  private activeVersion: string;
  private readonly acceptancesBySubmission = new Map<string, AgreementAcceptanceRecord[]>();
  private readonly ordersBySubmission = new Map<string, PublishingOrderRecord>();
  private readonly explicitSubmissions = new Map<string, SubmissionApprovalContext>();
  private readonly deskEngine: EditorialDeskEngine;

  constructor(deskEngine: EditorialDeskEngine = defaultEditorialDeskEngine) {
    this.deskEngine = deskEngine;
    const initial = createPlaceholderAgreement();
    this.agreementVersions.set(initial.version, initial);
    this.activeVersion = initial.version;
  }

  public getActiveAgreement(): PublishingAgreementVersion {
    return this.agreementVersions.get(this.activeVersion)!;
  }

  public getAgreementVersion(version: string): PublishingAgreementVersion | null {
    return this.agreementVersions.get(version) ?? null;
  }

  public listAgreementVersions(): PublishingAgreementVersion[] {
    return Array.from(this.agreementVersions.values());
  }

  public async publishAgreementVersion(
    input: PublishNewAgreementInput,
    actorId: string
  ): Promise<PublishingAgreementVersion> {
    const parsed = PublishNewAgreementSchema.parse(input);
    if (this.agreementVersions.has(parsed.version)) {
      throw new PublishingAgreementError(
        'VERSION_EXISTS',
        'An agreement with this version already exists',
        409
      );
    }

    const record: PublishingAgreementVersion = {
      version: parsed.version,
      title: parsed.title,
      plainSummary: parsed.plainSummary,
      bodyMarkdown: parsed.bodyMarkdown,
      sha256Checksum: sha256(parsed.bodyMarkdown),
      legalStatus: parsed.legalStatus,
      isNotForProduction: parsed.legalStatus !== 'legal_approved',
      effectiveFrom: new Date().toISOString(),
      updatedBy: actorId,
    };

    this.agreementVersions.set(record.version, record);
    this.activeVersion = record.version;

    await logAuditEvent({
      userId: actorId,
      action: 'publishing_agreement_published',
      resourceType: 'publishing_agreement',
      resourceId: record.version,
      details: {
        legalStatus: record.legalStatus,
        isNotForProduction: record.isNotForProduction,
        sha256Checksum: record.sha256Checksum,
      },
    });

    return record;
  }

  /**
   * Registers or updates approval state for a submission (also checks EditorialDeskEngine automatically).
   */
  public registerSubmissionContext(ctx: SubmissionApprovalContext): void {
    this.explicitSubmissions.set(ctx.submissionId, ctx);
  }

  private resolveSubmission(
    submissionId: string,
    actor: { id: string; role: string }
  ): SubmissionApprovalContext {
    const isStaff = actor.role === 'admin' || actor.role === 'super_admin';

    // 1. Check EditorialDeskEngine tickets first (by ticket.submissionId or ticket.id)
    const deskTickets = this.deskEngine.listTicketsForActor({ id: 'system', role: 'super_admin' });
    const ticket = deskTickets.find(
      (t) => t.submissionId === submissionId || t.id === submissionId
    );
    if (ticket) {
      if (!isStaff && ticket.authorId !== actor.id) {
        throw new PublishingAgreementError('NOT_FOUND', 'Submission not found', 404);
      }
      return {
        submissionId: ticket.submissionId,
        publicationId: ticket.publicationId,
        authorId: ticket.authorId,
        title: ticket.title,
        approved: ticket.column === 'approved',
      };
    }

    // 2. Check explicitly registered submission context
    const explicit = this.explicitSubmissions.get(submissionId);
    if (!explicit || (!isStaff && explicit.authorId !== actor.id)) {
      throw new PublishingAgreementError('NOT_FOUND', 'Submission not found', 404);
    }
    return explicit;
  }

  public getPublishablePlans(): PricingPlan[] {
    return DEFAULT_PRICING_PLANS.filter((p) => p.isActive && p.priceInr > 0);
  }

  public getPublishStatus(submissionId: string, actor: { id: string; role: string }) {
    const sub = this.resolveSubmission(submissionId, actor);
    const activeAgreement = this.getActiveAgreement();
    const acceptances = this.acceptancesBySubmission.get(sub.submissionId) ?? [];
    const currentAcceptance =
      acceptances.find((a) => a.agreementVersion === activeAgreement.version) ?? null;
    const order = this.ordersBySubmission.get(sub.submissionId) ?? null;

    return {
      submissionId: sub.submissionId,
      publicationId: sub.publicationId,
      title: sub.title,
      approved: sub.approved,
      plansUnlocked: sub.approved,
      availablePlans: sub.approved ? this.getPublishablePlans() : [],
      activeAgreement,
      acceptance: currentAcceptance,
      order,
    };
  }

  public async acceptAgreement(
    submissionId: string,
    input: AcceptPublishingAgreementInput,
    actor: {
      id: string;
      name: string;
      role: string;
      ipAddress?: string | null;
      userAgent?: string | null;
    }
  ): Promise<AgreementAcceptanceRecord> {
    const sub = this.resolveSubmission(submissionId, actor);
    if (sub.authorId !== actor.id) {
      throw new PublishingAgreementError(
        'FORBIDDEN',
        'Only the manuscript author may accept the publishing agreement',
        403
      );
    }
    if (!sub.approved) {
      throw new PublishingAgreementError(
        'APPROVAL_REQUIRED',
        'Publishing agreement can only be accepted after editorial approval',
        409
      );
    }

    const parsed = AcceptPublishingAgreementSchema.parse(input);
    const agreement = this.agreementVersions.get(parsed.agreementVersion);
    if (!agreement || agreement.version !== this.activeVersion) {
      throw new PublishingAgreementError(
        'AGREEMENT_VERSION_MISMATCH',
        'Agreement version is invalid or superseded',
        409
      );
    }

    const existingList = this.acceptancesBySubmission.get(sub.submissionId) ?? [];
    const alreadyAccepted = existingList.find(
      (a) => a.agreementVersion === agreement.version && a.userId === actor.id
    );
    if (alreadyAccepted) {
      return alreadyAccepted;
    }

    const record: AgreementAcceptanceRecord = {
      id: crypto.randomUUID(),
      userId: actor.id,
      userName: actor.name,
      submissionId: sub.submissionId,
      publicationId: parsed.publicationId ?? sub.publicationId,
      agreementVersion: agreement.version,
      agreementChecksum: agreement.sha256Checksum,
      acceptedAt: new Date().toISOString(),
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
    };

    existingList.push(record);
    this.acceptancesBySubmission.set(sub.submissionId, existingList);

    await logAuditEvent({
      userId: actor.id,
      action: 'publishing_agreement_accepted',
      resourceType: 'publishing_agreement_acceptance',
      resourceId: record.id,
      details: {
        submissionId: record.submissionId,
        publicationId: record.publicationId,
        agreementVersion: record.agreementVersion,
        agreementChecksum: record.agreementChecksum,
      },
      ipAddress: actor.ipAddress ?? undefined,
    });

    return record;
  }

  public async completeCheckoutAndPublish(
    submissionId: string,
    input: PublishingCheckoutInput,
    actor: { id: string; name: string; role: string }
  ): Promise<PublishingOrderRecord> {
    const sub = this.resolveSubmission(submissionId, actor);
    if (sub.authorId !== actor.id && actor.role !== 'admin' && actor.role !== 'super_admin') {
      throw new PublishingAgreementError('NOT_FOUND', 'Submission not found', 404);
    }

    // Hard server gate #1: NEVER allow checkout for unapproved / rejected work
    if (!sub.approved) {
      throw new PublishingAgreementError(
        'APPROVAL_REQUIRED',
        'Checkout is refused: publishing plans unlock only after editorial approval',
        409
      );
    }

    // Hard server gate #2: NEVER allow checkout without an accepted current publishing agreement
    const activeAgreement = this.getActiveAgreement();
    const acceptances = this.acceptancesBySubmission.get(sub.submissionId) ?? [];
    const acceptance = acceptances.find(
      (a) => a.agreementVersion === activeAgreement.version && a.userId === sub.authorId
    );
    if (!acceptance) {
      throw new PublishingAgreementError(
        'AGREEMENT_REQUIRED',
        'Publishing agreement must be accepted before payment and publication',
        409
      );
    }

    const parsed = PublishingCheckoutSchema.parse(input);
    const plan = this.getPublishablePlans().find((p) => p.id === parsed.planId);
    if (!plan) {
      throw new PublishingAgreementError('INVALID_PLAN', 'Selected publishing plan is not available', 400);
    }

    const existingOrder = this.ordersBySubmission.get(sub.submissionId);
    if (existingOrder && existingOrder.status !== 'cancelled_breach') {
      return existingOrder;
    }

    const baseAmountInr = plan.priceInr;

    const gstAmountInr = Math.round(baseAmountInr * 0.18);
    const totalAmountInr = baseAmountInr + gstAmountInr;

    // QC (Claude, owner-approved merge): NEVER publish on an unverified payment. The reference must be a
    // real order that a signature-verified provider webhook marked 'paid', owned by this author, covering
    // the full amount incl. GST, and not already used for another publication. Free plans need no payment.
    if (totalAmountInr > 0) {
      const ref = parsed.paymentReference?.trim();
      const paid = ref ? defaultPaymentEngine.getOrder(ref) : undefined;
      const reused = ref ? [...this.ordersBySubmission.values()].some((o) => o.paymentReference === ref) : false;
      if (!paid || paid.status !== 'paid' || paid.userId !== sub.authorId || paid.amount < totalAmountInr || reused) {
        throw new PublishingAgreementError('PAYMENT_NOT_VERIFIED', 'Payment has not been verified for this publishing package', 402);
      }
    }
    const now = new Date().toISOString();
    const assignedIsbn = parsed.assignIsbnNow?.trim() || null;

    const order: PublishingOrderRecord = {
      id: crypto.randomUUID(),
      submissionId: sub.submissionId,
      publicationId: parsed.publicationId ?? sub.publicationId,
      authorId: sub.authorId,
      planId: plan.id,
      planName: plan.name,
      baseAmountInr,
      gstAmountInr,
      totalAmountInr,
      agreementAcceptanceId: acceptance.id,
      agreementVersion: acceptance.agreementVersion,
      paymentReference: totalAmountInr > 0 ? parsed.paymentReference!.trim() : (parsed.paymentReference ?? 'free_plan'),
      status: 'published',
      isbnStatus: assignedIsbn ? 'assigned' : 'requested',
      isbn: assignedIsbn,
      isPubliclyVisible: true,
      paidAt: now,
      publishedAt: now,
      breachCancellation: null,
    };

    this.ordersBySubmission.set(sub.submissionId, order);

    await logAuditEvent({
      userId: actor.id,
      action: 'publishing_package_paid',
      resourceType: 'publishing_order',
      resourceId: order.id,
      details: {
        submissionId: order.submissionId,
        planId: order.planId,
        totalAmountInr: order.totalAmountInr,
        agreementVersion: order.agreementVersion,
      },
    });

    await logAuditEvent({
      userId: actor.id,
      action: 'publication_publish_triggered',
      resourceType: 'publication',
      resourceId: order.publicationId,
      details: {
        submissionId: order.submissionId,
        isbnStatus: order.isbnStatus,
        isbn: order.isbn,
      },
    });

    await NotificationService.notify({
      userId: sub.authorId,
      userEmail: `${sub.authorId}@waims.org`,
      userName: actor.name,
      event: 'editorial.status_changed',
      category: 'editorial',
      title: `Publication Activated: ${sub.title}`,
      message: `Your publishing package (${plan.name}) is paid and ISBN assignment (${order.isbnStatus}) has started.`,
      actionUrl: `/studio/books`,
    });

    return order;
  }

  public async cancelForOriginalityBreach(
    submissionId: string,
    input: BreachCancellationInput,
    adminActor: { id: string; role: string }
  ): Promise<PublishingOrderRecord> {
    if (adminActor.role !== 'admin' && adminActor.role !== 'super_admin') {
      throw new PublishingAgreementError('FORBIDDEN', 'Only admins may cancel publications for breach', 403);
    }

    const parsed = BreachCancellationSchema.parse(input);
    const existing = this.ordersBySubmission.get(submissionId);
    if (!existing) {
      throw new PublishingAgreementError('ORDER_NOT_FOUND', 'Published order not found for submission', 404);
    }

    const now = new Date().toISOString();
    const cancelled: PublishingOrderRecord = {
      ...existing,
      status: 'cancelled_breach',
      isbnStatus: 'revoked',
      isPubliclyVisible: false,
      breachCancellation: {
        cancelledAt: now,
        cancelledBy: adminActor.id,
        reason: parsed.reason,
        refundDisposition: parsed.refundDisposition,
      },
    };
    this.ordersBySubmission.set(submissionId, cancelled);

    await logAuditEvent({
      userId: adminActor.id,
      action: 'publishing_cancelled_breach',
      resourceType: 'publication',
      resourceId: cancelled.publicationId,
      details: {
        submissionId,
        reason: parsed.reason,
        refundDisposition: parsed.refundDisposition,
      },
    });

    await NotificationService.notify({
      userId: cancelled.authorId,
      userEmail: `${cancelled.authorId}@waims.org`,
      userName: 'Author',
      event: 'editorial.status_changed',
      category: 'editorial',
      title: 'Publication Cancelled Due to Originality Breach',
      message: `Your publication was hidden and cancelled per the WAIMS Publishing Agreement. Reason: ${parsed.reason}`,
      actionUrl: `/studio/submissions`,
    });

    return cancelled;
  }

  public updateOrderIdentifiers(
    submissionId: string,
    identifiers: { isbn?: string; doi?: string }
  ): PublishingOrderRecord | null {
    const order = this.ordersBySubmission.get(submissionId.trim());
    if (!order) return null;
    if (identifiers.isbn !== undefined) {
      order.isbn = identifiers.isbn;
      order.isbnStatus = 'assigned';
    }
    if (identifiers.doi !== undefined) {
      (order as unknown as Record<string, unknown>).doi = identifiers.doi;
    }
    this.ordersBySubmission.set(submissionId.trim(), order);
    return order;
  }

  public clear(): void {
    this.agreementVersions.clear();
    this.acceptancesBySubmission.clear();
    this.ordersBySubmission.clear();
    this.explicitSubmissions.clear();
    const initial = createPlaceholderAgreement();
    this.agreementVersions.set(initial.version, initial);
    this.activeVersion = initial.version;
  }
}

const g_pubAgreement = globalThis as unknown as {
  __waimsPublishingAgreementStore?: PublishingAgreementStore;
};
export const defaultPublishingAgreementStore: PublishingAgreementStore =
  (g_pubAgreement.__waimsPublishingAgreementStore ??= new PublishingAgreementStore(
    defaultEditorialDeskEngine
  ));
