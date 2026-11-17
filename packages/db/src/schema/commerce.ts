import { pgTable, text, timestamp, uuid, integer, doublePrecision, boolean } from 'drizzle-orm/pg-core';
import { users } from './users';

export const plans = pgTable('plans', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  priceInr: integer('price_inr').notNull(),
  priceUsd: integer('price_usd').notNull(),
  description: text('description'),
  featuresJson: text('features_json'),
  active: boolean('active').default(true).notNull()
});

export const orders = pgTable('orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  planId: uuid('plan_id').references(() => plans.id),
  publicationId: uuid('publication_id'),
  amountInr: integer('amount_inr').notNull(),
  status: text('status').notNull().default('pending'), // pending, paid, failed, refunded
  paymentProvider: text('payment_provider'), // razorpay, stripe
  paymentId: text('payment_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

export const invoices = pgTable('invoices', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').references(() => orders.id).notNull().unique(),
  invoiceNumber: text('invoice_number').notNull().unique(),
  customerGstin: text('customer_gstin'),
  supplierGstin: text('supplier_gstin').default('07AAACW1234F1Z5').notNull(),
  stateCode: text('state_code').notNull(),
  sacCode: text('sac_code').default('998311').notNull(), // IT & academic publishing consulting services
  baseAmount: doublePrecision('base_amount').notNull(),
  cgst: doublePrecision('cgst').default(0).notNull(),
  sgst: doublePrecision('sgst').default(0).notNull(),
  igst: doublePrecision('igst').default(0).notNull(),
  totalAmount: doublePrecision('total_amount').notNull(),
  invoicePdfUrl: text('invoice_pdf_url'),
  issuedAt: timestamp('issued_at').defaultNow().notNull()
});

export const coupons = pgTable('coupons', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: text('code').notNull().unique(),
  discountPercent: integer('discount_percent').notNull(),
  maxUses: integer('max_uses').default(100).notNull(),
  usedCount: integer('used_count').default(0).notNull(),
  validUntil: timestamp('valid_until'),
  active: boolean('active').default(true).notNull()
});
