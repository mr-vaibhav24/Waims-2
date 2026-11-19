'use server';

import crypto from 'node:crypto';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { defaultPaymentEngine, defaultPublishingAgreementStore } from '@waims/db';
import type { PublishingAgreementVersion, PublishingOrderRecord, AgreementAcceptanceRecord } from '@waims/types';
import { getStudioAccess } from '../../../../components/studio/guard';
import { getSessionUser } from '../../../../lib/session';

/*
 * P2-T29b publish step over the P2-T29 engine: plans unlock after editorial approval → click-accept the
 * versioned agreement → pay (payment engine order, confirmed only by a signature-verified provider
 * webhook) → publish. The server re-checks every gate; the UI only guides.
 */
export interface PlanView { id: string; name: string; badge?: string; description: string; priceInr: number; gstInr: number; totalInr: number; features: string[] }
export interface PublishView {
  approved: boolean; title: string; plans: PlanView[];
  agreement: Pick<PublishingAgreementVersion, 'version' | 'title' | 'plainSummary' | 'bodyMarkdown' | 'isNotForProduction'>;
  acceptance: Pick<AgreementAcceptanceRecord, 'acceptedAt' | 'agreementVersion'> | null;
  order: Pick<PublishingOrderRecord, 'planName' | 'totalAmountInr' | 'status' | 'isbnStatus' | 'isbn' | 'paymentReference'> | null;
  devPayments: boolean;
}

async function me() {
  const a = await getStudioAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  return { id: a.user.id, name: a.user.name ?? 'Author', role: String(a.user.role) };
}
const okId = (s: string) => /^[A-Za-z0-9_-]{1,80}$/.test(s);
const devPayments = () => process.env.NODE_ENV !== 'production' && process.env.WAIMS_DEV_PAYMENTS !== 'off';
const gst = (n: number) => Math.round(n * 0.18);

export async function loadPublishAction(submissionId: string): Promise<PublishView | null> {
  const u = await me();
  if (!okId(submissionId)) return null;
  try {
    const s = defaultPublishingAgreementStore.getPublishStatus(submissionId, u);
    const a = s.activeAgreement;
    return {
      approved: s.approved, title: s.title,
      plans: s.availablePlans.map((p) => ({ id: p.id, name: p.name, badge: p.badge, description: p.description, priceInr: p.priceInr, gstInr: gst(p.priceInr), totalInr: p.priceInr + gst(p.priceInr), features: p.features.slice(0, 6) })),
      agreement: { version: a.version, title: a.title, plainSummary: a.plainSummary, bodyMarkdown: a.bodyMarkdown, isNotForProduction: a.isNotForProduction },
      acceptance: s.acceptance ? { acceptedAt: s.acceptance.acceptedAt, agreementVersion: s.acceptance.agreementVersion } : null,
      order: s.order ? { planName: s.order.planName, totalAmountInr: s.order.totalAmountInr, status: s.order.status, isbnStatus: s.order.isbnStatus, isbn: s.order.isbn, paymentReference: s.order.paymentReference } : null,
      devPayments: devPayments(),
    };
  } catch { return null; }
}

export async function acceptAgreementAction(submissionId: string, version: string): Promise<{ ok: boolean; error?: string }> {
  const u = await me();
  if (!okId(submissionId)) return { ok: false, error: 'Not found.' };
  const h = await headers();
  try {
    await defaultPublishingAgreementStore.acceptAgreement(submissionId, { agreementVersion: version, accepted: true }, { ...u, ipAddress: h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null, userAgent: h.get('user-agent')?.slice(0, 200) ?? null });
    revalidatePath(`/studio/submissions/${submissionId}`);
    return { ok: true };
  } catch (e) {
    const c = (e as { code?: string }).code;
    return { ok: false, error: c === 'APPROVAL_REQUIRED' ? 'Your work needs editorial approval first.' : c === 'VERSION_MISMATCH' || c === 'AGREEMENT_VERSION_MISMATCH' ? 'The agreement was just updated. Please read the new version.' : 'Could not record your acceptance. Please try again.' };
  }
}

/** Creates a pending payment order for the chosen plan (amount incl. GST, decided on the server). */
export async function startPaymentAction(submissionId: string, planId: string): Promise<{ ok: true; orderId: string; checkoutUrl: string; totalInr: number } | { ok: false; error: string }> {
  const u = await me();
  if (!okId(submissionId)) return { ok: false, error: 'Not found.' };
  const status = await loadPublishAction(submissionId);
  if (!status?.approved) return { ok: false, error: 'Your work needs editorial approval first.' };
  if (!status.acceptance) return { ok: false, error: 'Please accept the publishing agreement first.' };
  const plan = status.plans.find((p) => p.id === planId);
  if (!plan) return { ok: false, error: 'Choose a plan.' };
  const session = await getSessionUser();
  const orderId = `pub_${crypto.randomUUID()}`;
  try {
    const r = await defaultPaymentEngine.createCheckout({
      orderId, userId: /^[0-9a-f-]{36}$/i.test(u.id) ? u.id : crypto.randomUUID(), amount: plan.totalInr, currency: 'INR',
      customerEmail: session?.email ?? 'author@example.invalid', customerName: u.name, description: `Publishing package: ${plan.name}`,
      redirectUrl: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/studio/submissions/${submissionId}`, provider: 'razorpay',
    });
    // The payment engine keys orders by the author's id; keep that link exact for the publish gate
    const o = defaultPaymentEngine.getOrder(orderId) as { userId: string } | undefined;
    if (o) o.userId = u.id;
    return { ok: true, orderId, checkoutUrl: r.checkoutUrl, totalInr: plan.totalInr };
  } catch { return { ok: false, error: 'Could not start the payment. Please try again.' }; }
}

/** DEV ONLY: sends a correctly signed provider webhook through the normal verification path. */
export async function simulatePaymentAction(orderId: string): Promise<{ ok: boolean; error?: string }> {
  const u = await me();
  if (!devPayments()) return { ok: false, error: 'Not available.' };
  const order = /^pub_[0-9a-f-]{36}$/.test(orderId) ? defaultPaymentEngine.getOrder(orderId) : undefined;
  if (!order || order.userId !== u.id) return { ok: false, error: 'Order not found.' };
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET || 'dev-only-webhook-secret';
  const body = JSON.stringify({ event: 'payment.captured', event_id: `evt_${crypto.randomUUID()}`, payload: { payment: { entity: { id: `pay_dev_${Date.now()}`, order_id: orderId, amount: Math.round(order.amount * 100), currency: 'INR' } } } });
  const sig = crypto.createHmac('sha256', secret).update(body).digest('hex');
  const r = await defaultPaymentEngine.handleWebhook('razorpay', body, sig, secret);
  return r.success ? { ok: true } : { ok: false, error: 'Payment could not be confirmed.' };
}

export async function completePublishAction(submissionId: string, planId: string, orderId: string): Promise<{ ok: boolean; error?: string }> {
  const u = await me();
  if (!okId(submissionId)) return { ok: false, error: 'Not found.' };
  try {
    await defaultPublishingAgreementStore.completeCheckoutAndPublish(submissionId, { planId, paymentReference: orderId }, u);
    revalidatePath(`/studio/submissions/${submissionId}`); revalidatePath('/studio');
    return { ok: true };
  } catch (e) {
    const c = (e as { code?: string }).code;
    return { ok: false, error: c === 'PAYMENT_NOT_VERIFIED' ? 'We haven’t received confirmation of your payment yet. If you paid, wait a moment and try again.' : c === 'AGREEMENT_REQUIRED' ? 'Please accept the publishing agreement first.' : c === 'APPROVAL_REQUIRED' ? 'Your work needs editorial approval first.' : 'Could not publish. Please try again.' };
  }
}
