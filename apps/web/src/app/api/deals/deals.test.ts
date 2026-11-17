import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  defaultAuthEngine,
  defaultDealPipelineEngine,
  defaultPaymentEngine,
  EmailChannelAdapter
} from '@waims/db';
import { GET as listDeals, POST as createDeal } from './route';
import { GET as getDeal, PATCH as patchDeal } from './[id]/route';
import { GET as getQuotes, POST as createQuote } from './[id]/quotes/route';
import { POST as acceptQuote } from './[id]/accept/route';

function makeReq(
  url: string,
  method: string,
  options?: { cookie?: string; body?: unknown; ip?: string }
): NextRequest {
  const headers = new Headers();
  if (options?.body !== undefined) headers.set('content-type', 'application/json');
  headers.set('x-forwarded-for', options?.ip ?? '198.51.100.40');
  if (options?.cookie) headers.set('cookie', `waims_session=${options.cookie}`);

  return new NextRequest(url, {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined
  });
}

describe('API /api/deals (P6-T03 Deal Pipeline E2E)', () => {
  let adminToken: string;
  let consultantAToken: string;
  let consultantAId: string;
  let consultantBToken: string;
  let customerToken: string;
  let seq = 0;

  beforeEach(async () => {
    seq += 1;
    defaultDealPipelineEngine.reset();
    EmailChannelAdapter.reset();

    const suffix = `${seq}-${Date.now()}`;
    const registerAndLogin = async (
      prefix: string,
      role: 'admin' | 'proofreader' | 'broadcast_media' | 'author'
    ) => {
      const email = `${prefix}-${suffix}@example.edu`;
      const reg = await defaultAuthEngine.register({
        email,
        password: 'Password123!',
        name: `${prefix} User`,
        role
      });
      const login = await defaultAuthEngine.login({ email, password: 'Password123!' });
      return { id: reg.user.id, token: login.sessionToken! };
    };

    const admin = await registerAndLogin('deal-admin', 'admin');
    const cA = await registerAndLogin('deal-consultant-a', 'proofreader');
    const cB = await registerAndLogin('deal-consultant-b', 'broadcast_media');
    const cust = await registerAndLogin('deal-customer', 'author');

    adminToken = admin.token;
    consultantAToken = cA.token;
    consultantAId = cA.id;
    consultantBToken = cB.token;
    customerToken = cust.token;
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await listDeals(makeReq('http://localhost:3000/api/deals', 'GET'));
    expect(res.status).toBe(401);
  });

  it('runs E2E lead -> consultation -> GST quote -> won (order created) -> board while enforcing consultant A01 isolation', async () => {
    // 1. Customer creates deal linked to a booking
    const createRes = await createDeal(
      makeReq('http://localhost:3000/api/deals', 'POST', {
        cookie: customerToken,
        body: {
          title: 'University Journal Website Development',
          serviceType: 'website_development',
          buyerCountry: 'IN',
          buyerStateCode: '07',
          bookingId: 'bk-e2e-501',
          requirements: 'Full journal showcase website with search and author profiles.'
        }
      })
    );
    expect(createRes.status).toBe(201);
    const createdBody = await createRes.json();
    const dealId = createdBody.deal.id as string;
    expect(createdBody.deal.stage).toBe('consultation');

    // 2. Admin assigns Consultant A
    const assignRes = await patchDeal(
      makeReq(`http://localhost:3000/api/deals/${dealId}`, 'PATCH', {
        cookie: adminToken,
        body: { assignedConsultantId: consultantAId }
      }),
      { params: Promise.resolve({ id: dealId }) }
    );
    expect(assignRes.status).toBe(200);

    // 3. Consultant B is strictly blocked (OWASP A01)
    const forbiddenGet = await getDeal(
      makeReq(`http://localhost:3000/api/deals/${dealId}`, 'GET', { cookie: consultantBToken }),
      { params: Promise.resolve({ id: dealId }) }
    );
    expect(forbiddenGet.status).toBe(403);

    const forbiddenQuote = await createQuote(
      makeReq(`http://localhost:3000/api/deals/${dealId}/quotes`, 'POST', {
        cookie: consultantBToken,
        body: {
          currency: 'INR',
          validUntil: '2099-01-01T00:00:00Z',
          items: [{ description: 'Unauthorized quote', quantity: 1, unitPrice: 1000 }]
        }
      }),
      { params: Promise.resolve({ id: dealId }) }
    );
    expect(forbiddenQuote.status).toBe(403);

    // 4. Assigned Consultant A issues GST quote (30,000 + 18% GST = 35,400)
    const quoteRes = await createQuote(
      makeReq(`http://localhost:3000/api/deals/${dealId}/quotes`, 'POST', {
        cookie: consultantAToken,
        body: {
          currency: 'INR',
          validUntil: '2099-01-01T00:00:00Z',
          items: [{ description: 'Next.js Research Website', quantity: 1, unitPrice: 30000 }]
        }
      }),
      { params: Promise.resolve({ id: dealId }) }
    );
    expect(quoteRes.status).toBe(201);
    const quoteBody = await quoteRes.json();
    expect(quoteBody.quote.tax.totalInvoiceAmount).toBe(35400);

    // Printable quote HTML renders with sandbox CSP
    const htmlRes = await getQuotes(
      makeReq(`http://localhost:3000/api/deals/${dealId}/quotes?format=html`, 'GET', {
        cookie: customerToken
      }),
      { params: Promise.resolve({ id: dealId }) }
    );
    expect(htmlRes.status).toBe(200);
    expect(htmlRes.headers.get('content-type')).toContain('text/html');
    expect(htmlRes.headers.get('content-security-policy')).toContain('sandbox');
    const htmlText = await htmlRes.text();
    expect(htmlText).toContain('INR 35400.00');

    // 5. Customer accepts quote -> won + payment order created
    const acceptRes = await acceptQuote(
      makeReq(`http://localhost:3000/api/deals/${dealId}/accept`, 'POST', {
        cookie: customerToken,
        body: { quoteId: quoteBody.quote.id }
      }),
      { params: Promise.resolve({ id: dealId }) }
    );
    expect(acceptRes.status).toBe(200);
    const acceptBody = await acceptRes.json();
    expect(acceptBody.deal.stage).toBe('won');
    expect(acceptBody.order.amount).toBe(35400);
    expect(defaultPaymentEngine.getOrder(acceptBody.order.orderId)?.amount).toBe(35400);

    // 6. Admin fetches pipeline board
    const boardRes = await listDeals(
      makeReq('http://localhost:3000/api/deals?view=board', 'GET', { cookie: adminToken })
    );
    expect(boardRes.status).toBe(200);
    const boardBody = await boardRes.json();
    expect(boardBody.board.totalDeals).toBe(1);
    expect(boardBody.board.wonValue).toBe(35400);
  });
});
