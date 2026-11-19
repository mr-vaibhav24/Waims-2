import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultPaymentEngine, defaultPublishingAgreementStore } from '@waims/db';
import { GET as getAgreement } from '../../publishing/agreement/route';
import { PUT as putAgreement } from '../../admin/publishing/agreement/route';
import { GET as getStatus } from './[submissionId]/status/route';
import { POST as acceptAgreement } from './[submissionId]/accept-agreement/route';
import { POST as checkoutPublish } from './[submissionId]/checkout/route';
import { POST as cancelBreach } from '../../admin/publish/[submissionId]/cancel-breach/route';

function signIn(
  name: string,
  email: string,
  role: 'author' | 'admin' | 'super_admin'
): { token: string; userId: string } {
  const { user } = defaultAuthEngine.register({
    name,
    email,
    password: 'Str0ng!Passw0rd#2026',
    role,
  });
  const res = defaultAuthEngine.login({ email, password: 'Str0ng!Passw0rd#2026' });
  if (!res.success || !res.sessionToken) throw new Error('login failed');
  return { token: res.sessionToken, userId: user.id };
}

function makeReq(
  url: string,
  init: { method?: string; token?: string; body?: unknown } = {}
): NextRequest {
  const headers = new Headers();
  if (init.token) headers.set('cookie', `waims_session=${init.token}`);
  if (init.body !== undefined) headers.set('content-type', 'application/json');
  return new NextRequest(url, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

describe('P2-T29 Publishing Agreement & Pay-After-Approval HTTP API', () => {
  beforeEach(() => {
    defaultPublishingAgreementStore.clear();
  });

  it('enforces pay-after-approval, click-accept versioned agreement, A01 404 isolation, and breach cancellation', async () => {
    const s = `${Date.now()}-${Math.random()}`;
    const authorA = signIn('Author A', `pa-a-${s}@example.test`, 'author');
    const authorB = signIn('Author B', `pa-b-${s}@example.test`, 'author');
    const superAdmin = signIn('Super Admin', `pa-sa-${s}@example.test`, 'super_admin');

    // Public active agreement is clearly flagged NOT FOR PRODUCTION
    const agRes = await getAgreement(makeReq('http://localhost/api/publishing/agreement'));
    expect(agRes.status).toBe(200);
    const { agreement } = await agRes.json();
    expect(agreement.isNotForProduction).toBe(true);

    // Super admin can upload legal_approved agreement version; author gets 403
    const authorPut = await putAgreement(
      makeReq('http://localhost/api/admin/publishing/agreement', {
        method: 'PUT',
        token: authorA.token,
        body: {
          version: '1.0.0',
          title: 'Final Agreement',
          plainSummary: ['Author keeps copyright'],
          bodyMarkdown: 'A'.repeat(60),
          legalStatus: 'legal_approved',
        },
      })
    );
    expect(authorPut.status).toBe(403);

    const saPut = await putAgreement(
      makeReq('http://localhost/api/admin/publishing/agreement', {
        method: 'PUT',
        token: superAdmin.token,
        body: {
          version: '1.0.0',
          title: 'WAIMS Author Publishing Agreement v1',
          plainSummary: ['Author retains full copyright; WAIMS holds publishing licence.'],
          bodyMarkdown:
            'This lawyer-reviewed publishing agreement confirms copyright remains with the author and payment buys production services only.',
          legalStatus: 'legal_approved',
        },
      })
    );
    expect(saPut.status).toBe(201);

    // Unapproved submission cannot checkout -> 409 APPROVAL_REQUIRED
    defaultPublishingAgreementStore.registerSubmissionContext({
      submissionId: 'sub-pending',
      publicationId: 'pub-pending',
      authorId: authorA.userId,
      title: 'Pending Book',
      approved: false,
    });
    const blockedCheckout = await checkoutPublish(
      makeReq('http://localhost/api/studio/publish/sub-pending/checkout', {
        method: 'POST',
        token: authorA.token,
        body: { planId: 'student_author' },
      }),
      { params: Promise.resolve({ submissionId: 'sub-pending' }) }
    );
    expect(blockedCheckout.status).toBe(409);

    // Approved submission: A01 hides from Author B (404)
    defaultPublishingAgreementStore.registerSubmissionContext({
      submissionId: 'sub-ok',
      publicationId: 'pub-ok',
      authorId: authorA.userId,
      title: 'Approved Volume',
      approved: true,
    });
    const peek = await getStatus(
      makeReq('http://localhost/api/studio/publish/sub-ok/status', { token: authorB.token }),
      { params: Promise.resolve({ submissionId: 'sub-ok' }) }
    );
    expect(peek.status).toBe(404);

    // Author A checks status -> plans unlocked
    const okStatus = await getStatus(
      makeReq('http://localhost/api/studio/publish/sub-ok/status', { token: authorA.token }),
      { params: Promise.resolve({ submissionId: 'sub-ok' }) }
    );
    expect(okStatus.status).toBe(200);
    expect((await okStatus.json()).plansUnlocked).toBe(true);

    // Accept v1.0.0 -> checkout -> published -> super admin cancels on breach
    const accRes = await acceptAgreement(
      makeReq('http://localhost/api/studio/publish/sub-ok/accept-agreement', {
        method: 'POST',
        token: authorA.token,
        body: { agreementVersion: '1.0.0', accepted: true },
      }),
      { params: Promise.resolve({ submissionId: 'sub-ok' }) }
    );
    expect(accRes.status).toBe(201);

    // QC: unpaid checkout is refused (402); then a verified paid order (full amount incl. GST) publishes
    const unpaid = await checkoutPublish(
      makeReq('http://localhost/api/studio/publish/sub-ok/checkout', { method: 'POST', token: authorA.token, body: { planId: 'individual_author', paymentReference: 'ord-none' } }),
      { params: Promise.resolve({ submissionId: 'sub-ok' }) }
    );
    expect(unpaid.status).toBe(402);
    const plan = defaultPublishingAgreementStore.getPublishablePlans().find((p) => p.id === 'individual_author')!;
    (defaultPaymentEngine as unknown as { orders: Map<string, unknown> }).orders.set('ord-web-paid', {
      orderId: 'ord-web-paid', userId: authorA.userId, amount: plan.priceInr + Math.round(plan.priceInr * 0.18), currency: 'INR', status: 'paid', provider: 'razorpay', createdAt: new Date(), updatedAt: new Date(),
    });
    const payRes = await checkoutPublish(
      makeReq('http://localhost/api/studio/publish/sub-ok/checkout', {
        method: 'POST',
        token: authorA.token,
        body: { planId: 'individual_author', paymentReference: 'ord-web-paid' },
      }),
      { params: Promise.resolve({ submissionId: 'sub-ok' }) }
    );
    expect(payRes.status).toBe(201);
    const { order } = await payRes.json();
    expect(order.status).toBe('published');
    expect(order.agreementVersion).toBe('1.0.0');

    const breachRes = await cancelBreach(
      makeReq('http://localhost/api/admin/publish/sub-ok/cancel-breach', {
        method: 'POST',
        token: superAdmin.token,
        body: {
          reason: 'Confirmed prior commercial publication elsewhere',
          refundDisposition: 'no_refund_per_breach_clause',
        },
      }),
      { params: Promise.resolve({ submissionId: 'sub-ok' }) }
    );
    expect(breachRes.status).toBe(200);
    expect((await breachRes.json()).order.isPubliclyVisible).toBe(false);
  });
});
