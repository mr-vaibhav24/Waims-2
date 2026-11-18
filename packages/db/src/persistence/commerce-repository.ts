import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { AppError, type UserRole } from '@waims/types';
import { logAuditEvent } from '../audit';
import { calculateGstBreakdown } from '../commerce/tax';
import { createDbClient, type DbClient } from '../index';
import { coupons, invoices, orders } from '../schema/commerce';

export interface PersistentOrderRow {
  id: string;
  userId: string;
  planId: string | null;
  publicationId: string | null;
  amountInr: number;
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  paymentProvider: string | null;
  paymentId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PersistentInvoiceRow {
  id: string;
  orderId: string;
  invoiceNumber: string;
  customerGstin: string | null;
  supplierGstin: string;
  stateCode: string;
  sacCode: string;
  baseAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
  invoicePdfUrl: string | null;
  issuedAt: Date;
}

export interface PersistentCouponRow {
  id: string;
  code: string;
  discountPercent: number;
  maxUses: number;
  usedCount: number;
  validUntil: Date | null;
  active: boolean;
}

export interface CommercePersistenceDriver {
  insertOrder(row: Omit<PersistentOrderRow, 'createdAt' | 'updatedAt'>): Promise<PersistentOrderRow>;
  findOrderById(id: string): Promise<PersistentOrderRow | null>;
  listOrdersByUser(userId: string): Promise<PersistentOrderRow[]>;
  listAllOrders(): Promise<PersistentOrderRow[]>;
  updateOrder(
    id: string,
    patch: Partial<Pick<PersistentOrderRow, 'status' | 'paymentProvider' | 'paymentId'>>
  ): Promise<PersistentOrderRow | null>;
  insertInvoice(row: Omit<PersistentInvoiceRow, 'issuedAt'>): Promise<PersistentInvoiceRow>;
  findInvoiceByOrderId(orderId: string): Promise<PersistentInvoiceRow | null>;
  countInvoices(): Promise<number>;
  findCouponByCode(code: string): Promise<PersistentCouponRow | null>;
  incrementCouponUse(couponId: string, nextCount: number): Promise<void>;
}

/**
 * Real PostgreSQL + Drizzle ORM driver for Commerce Orders, GST Invoices & Coupons (Queue v5 Item 3 Domain 6).
 */
export class DrizzleCommercePersistenceDriver implements CommercePersistenceDriver {
  constructor(private readonly db: DbClient) {}

  public async insertOrder(row: Omit<PersistentOrderRow, 'createdAt' | 'updatedAt'>) {
    const res = await this.db.insert(orders).values(row).returning();
    return this.mapOrder(res[0]!);
  }

  public async findOrderById(id: string) {
    const res = await this.db.select().from(orders).where(eq(orders.id, id)).limit(1);
    return res[0] ? this.mapOrder(res[0]) : null;
  }

  public async listOrdersByUser(userId: string) {
    const res = await this.db
      .select()
      .from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt));
    return res.map((r) => this.mapOrder(r));
  }

  public async listAllOrders() {
    const res = await this.db.select().from(orders).orderBy(desc(orders.createdAt));
    return res.map((r) => this.mapOrder(r));
  }

  public async updateOrder(
    id: string,
    patch: Partial<Pick<PersistentOrderRow, 'status' | 'paymentProvider' | 'paymentId'>>
  ) {
    const res = await this.db
      .update(orders)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();
    return res[0] ? this.mapOrder(res[0]) : null;
  }

  public async insertInvoice(row: Omit<PersistentInvoiceRow, 'issuedAt'>) {
    const res = await this.db.insert(invoices).values(row).returning();
    return res[0]!;
  }

  public async findInvoiceByOrderId(orderId: string) {
    const res = await this.db
      .select()
      .from(invoices)
      .where(eq(invoices.orderId, orderId))
      .limit(1);
    return res[0] ?? null;
  }

  public async countInvoices() {
    const rows = await this.db.select({ id: invoices.id }).from(invoices);
    return rows.length;
  }

  public async findCouponByCode(code: string) {
    const res = await this.db
      .select()
      .from(coupons)
      .where(eq(coupons.code, code.trim().toUpperCase()))
      .limit(1);
    return res[0] ?? null;
  }

  public async incrementCouponUse(couponId: string, nextCount: number) {
    await this.db.update(coupons).set({ usedCount: nextCount }).where(eq(coupons.id, couponId));
  }

  private mapOrder(r: typeof orders.$inferSelect): PersistentOrderRow {
    return {
      id: r.id,
      userId: r.userId,
      planId: r.planId,
      publicationId: r.publicationId,
      amountInr: r.amountInr,
      status: r.status as PersistentOrderRow['status'],
      paymentProvider: r.paymentProvider,
      paymentId: r.paymentId,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt
    };
  }
}

export interface CommerceActor {
  id: string;
  role: UserRole;
}

const ADMIN_ROLES: ReadonlySet<UserRole> = new Set(['admin', 'super_admin']);

/**
 * Persistent Commerce & GST Invoice Repository (Queue v5 Item 3 Domain 6).
 * Enforces OWASP A01 (customer sees own orders only; 404 on others; admin-only refund/status transitions).
 */
export class PostgresCommerceRepository {
  constructor(private readonly driver: CommercePersistenceDriver) {}

  public async createOrder(
    actor: CommerceActor,
    input: {
      amountInr: number;
      planId?: string;
      publicationId?: string;
      couponCode?: string;
      paymentProvider?: string;
    }
  ): Promise<PersistentOrderRow> {
    if (!Number.isFinite(input.amountInr) || input.amountInr <= 0) {
      throw new AppError('Order amount must be positive', 400, 'INVALID_AMOUNT');
    }

    let finalAmount = Math.round(input.amountInr);
    if (input.couponCode) {
      const coupon = await this.driver.findCouponByCode(input.couponCode);
      if (!coupon || !coupon.active) {
        throw new AppError('Invalid or inactive coupon code', 400, 'INVALID_COUPON');
      }
      if (coupon.validUntil && coupon.validUntil < new Date()) {
        throw new AppError('Coupon has expired', 400, 'COUPON_EXPIRED');
      }
      if (coupon.usedCount >= coupon.maxUses) {
        throw new AppError('Coupon usage limit reached', 400, 'COUPON_EXHAUSTED');
      }
      finalAmount = Math.max(1, Math.round(finalAmount * (1 - coupon.discountPercent / 100)));
      await this.driver.incrementCouponUse(coupon.id, coupon.usedCount + 1);
    }

    return this.driver.insertOrder({
      id: crypto.randomUUID(),
      userId: actor.id,
      planId: input.planId ?? null,
      publicationId: input.publicationId ?? null,
      amountInr: finalAmount,
      status: 'pending',
      paymentProvider: input.paymentProvider ?? 'gokwik',
      paymentId: null
    });
  }

  public async getOrder(actor: CommerceActor, orderId: string): Promise<PersistentOrderRow> {
    const order = await this.driver.findOrderById(orderId);
    if (!order || (!ADMIN_ROLES.has(actor.role) && order.userId !== actor.id)) {
      throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    }
    return order;
  }

  public async listOrders(actor: CommerceActor): Promise<PersistentOrderRow[]> {
    return ADMIN_ROLES.has(actor.role)
      ? this.driver.listAllOrders()
      : this.driver.listOrdersByUser(actor.id);
  }

  public async markOrderPaidAndIssueGstInvoice(
    actor: CommerceActor,
    orderId: string,
    input: {
      paymentId: string;
      buyerCountry?: string;
      buyerStateCode?: string;
      buyerGstin?: string;
    }
  ): Promise<{ order: PersistentOrderRow; invoice: PersistentInvoiceRow }> {
    if (!ADMIN_ROLES.has(actor.role)) {
      throw new AppError('Forbidden: only system/admin can mark orders paid', 403, 'FORBIDDEN');
    }

    const order = await this.driver.findOrderById(orderId);
    if (!order) {
      throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    }

    const existingInvoice = await this.driver.findInvoiceByOrderId(orderId);
    if (order.status === 'paid' && existingInvoice) {
      return { order, invoice: existingInvoice };
    }

    const updated = (await this.driver.updateOrder(orderId, {
      status: 'paid',
      paymentId: input.paymentId
    }))!;

    const tax = calculateGstBreakdown({
      taxableAmount: order.amountInr,
      buyerCountry: input.buyerCountry ?? 'IN',
      buyerStateCode: input.buyerStateCode ?? '07',
      buyerGstin: input.buyerGstin,
      sacCode: '998431'
    });

    const seq = (await this.driver.countInvoices()) + 1;
    const fy = '2026-27';
    const invoice = await this.driver.insertInvoice({
      id: crypto.randomUUID(),
      orderId,
      invoiceNumber: `WAIMS/${fy}/${String(seq).padStart(4, '0')}`,
      customerGstin: input.buyerGstin ?? null,
      supplierGstin: '07AABCW1234F1Z5',
      stateCode: input.buyerStateCode ?? '07',
      sacCode: tax.hsnSacCode,
      baseAmount: tax.taxableAmount,
      cgst: tax.cgstAmount,
      sgst: tax.sgstAmount,
      igst: tax.igstAmount,
      totalAmount: tax.totalInvoiceAmount,
      invoicePdfUrl: null
    });

    await logAuditEvent({
      userId: actor.id,
      action: 'payment_completed',
      resourceType: 'order',
      resourceId: orderId,
      details: { paymentId: input.paymentId, invoiceNumber: invoice.invoiceNumber }
    });

    return { order: updated, invoice };
  }

  public async refundOrder(
    actor: CommerceActor,
    orderId: string,
    reason: string
  ): Promise<PersistentOrderRow> {
    if (!ADMIN_ROLES.has(actor.role)) {
      throw new AppError('Forbidden: only admins can process refunds', 403, 'FORBIDDEN');
    }
    const order = await this.driver.findOrderById(orderId);
    if (!order) {
      throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    }
    if (order.status !== 'paid') {
      throw new AppError('Only paid orders can be refunded', 409, 'INVALID_REFUND_STATE');
    }

    const refunded = (await this.driver.updateOrder(orderId, { status: 'refunded' }))!;
    await logAuditEvent({
      userId: actor.id,
      action: 'payment_refunded',
      resourceType: 'order',
      resourceId: orderId,
      details: { reason }
    });
    return refunded;
  }
}

export function createPostgresCommerceRepository(
  connectionString?: string
): PostgresCommerceRepository {
  const url = (connectionString ?? process.env.DATABASE_URL)?.trim();
  if (!url) {
    throw new AppError(
      'DATABASE_URL is required for PostgreSQL commerce persistence',
      500,
      'MISSING_DATABASE_URL'
    );
  }
  return new PostgresCommerceRepository(new DrizzleCommercePersistenceDriver(createDbClient(url)));
}
