import { describe, it, expect } from 'vitest';
import {
  PostgresCommerceRepository,
  type CommercePersistenceDriver,
  type PersistentCouponRow,
  type PersistentInvoiceRow,
  type PersistentOrderRow
} from './commerce-repository';

class SimulatedCommerceDriver implements CommercePersistenceDriver {
  public orders = new Map<string, PersistentOrderRow>();
  public invoices = new Map<string, PersistentInvoiceRow>();
  public coupons = new Map<string, PersistentCouponRow>();

  public async insertOrder(row: Omit<PersistentOrderRow, 'createdAt' | 'updatedAt'>) {
    const now = new Date();
    const created: PersistentOrderRow = { ...row, createdAt: now, updatedAt: now };
    this.orders.set(created.id, created);
    return { ...created };
  }
  public async findOrderById(id: string) {
    const o = this.orders.get(id);
    return o ? { ...o } : null;
  }
  public async listOrdersByUser(userId: string) {
    return Array.from(this.orders.values()).filter((o) => o.userId === userId);
  }
  public async listAllOrders() {
    return Array.from(this.orders.values());
  }
  public async updateOrder(
    id: string,
    patch: Partial<Pick<PersistentOrderRow, 'status' | 'paymentProvider' | 'paymentId'>>
  ) {
    const o = this.orders.get(id);
    if (!o) return null;
    const updated = { ...o, ...patch, updatedAt: new Date() };
    this.orders.set(id, updated);
    return { ...updated };
  }
  public async insertInvoice(row: Omit<PersistentInvoiceRow, 'issuedAt'>) {
    const created: PersistentInvoiceRow = { ...row, issuedAt: new Date() };
    this.invoices.set(created.orderId, created);
    return { ...created };
  }
  public async findInvoiceByOrderId(orderId: string) {
    const i = this.invoices.get(orderId);
    return i ? { ...i } : null;
  }
  public async countInvoices() {
    return this.invoices.size;
  }
  public async findCouponByCode(code: string) {
    return this.coupons.get(code.toUpperCase()) ?? null;
  }
  public async incrementCouponUse(couponId: string, nextCount: number) {
    for (const c of this.coupons.values()) {
      if (c.id === couponId) c.usedCount = nextCount;
    }
  }
}

describe('PostgresCommerceRepository (Queue v5 Item 3 — Commerce & GST Invoice Persistence)', () => {
  it('persists orders, coupons, GST invoices & refunds across restarts with strict 404 A01 isolation', async () => {
    const db = new SimulatedCommerceDriver();
    db.coupons.set('SCHOLAR10', {
      id: 'cpn-1',
      code: 'SCHOLAR10',
      discountPercent: 10,
      maxUses: 5,
      usedCount: 0,
      validUntil: null,
      active: true
    });

    const repo = new PostgresCommerceRepository(db);
    const buyerA = { id: 'buyer-a', role: 'author' as const };
    const buyerB = { id: 'buyer-b', role: 'author' as const };
    const admin = { id: 'admin-1', role: 'admin' as const };

    const order = await repo.createOrder(buyerA, { amountInr: 10000, couponCode: 'SCHOLAR10' });
    expect(order.amountInr).toBe(9000);

    // Buyer B gets 404 on Buyer A's order (A01 non-enumeration)
    await expect(repo.getOrder(buyerB, order.id)).rejects.toMatchObject({ statusCode: 404 });

    // Only admin can mark paid & issue GST invoice (idempotent)
    await expect(
      repo.markOrderPaidAndIssueGstInvoice(buyerA, order.id, { paymentId: 'pay_1' })
    ).rejects.toMatchObject({ statusCode: 403 });

    const { invoice } = await repo.markOrderPaidAndIssueGstInvoice(admin, order.id, {
      paymentId: 'pay_1',
      buyerCountry: 'IN',
      buyerStateCode: '07'
    });
    expect(invoice.invoiceNumber).toBe('WAIMS/2026-27/0001');
    expect(invoice.cgst).toBe(810);
    expect(invoice.sgst).toBe(810);
    expect(invoice.totalAmount).toBe(10620);

    // Survives restart & supports admin-only refund
    const restarted = new PostgresCommerceRepository(db);
    const refunded = await restarted.refundOrder(admin, order.id, 'Customer requested cancellation');
    expect(refunded.status).toBe('refunded');
  });
});
