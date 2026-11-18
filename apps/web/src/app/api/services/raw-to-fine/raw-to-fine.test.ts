import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultRawToFineEngine, generateTotpCode } from '@waims/db';
import { GET as listOrPriceList, POST as createOrder } from './route';
import { GET as getOrder, PATCH as patchOrder } from './[id]/route';
import { POST as acceptQuote } from './[id]/accept/route';
import {
  GET as getDeliverables,
  POST as attachDeliverable
} from './[id]/deliverables/route';

function createSessionToken(email: string, name: string, role: 'author' | 'admin' = 'author'): string {
  try {
    defaultAuthEngine.register({ email, name, password: 'StrongPassword123!', role });
  } catch {
    // already registered
  }

  let totpCode: string | undefined;
  if (role === 'admin') {
    const init = defaultAuthEngine.login({ email, password: 'StrongPassword123!' });
    if (init.requiresTwoFactor && init.user) {
      const setup = defaultAuthEngine.setupUserTotp(init.user.id);
      totpCode = generateTotpCode(setup.secret);
    }
  }

  const res = defaultAuthEngine.login({ email, password: 'StrongPassword123!', totpCode });
  if (!res.success || !res.sessionToken) {
    throw new Error(`Failed login for ${email}: ${res.error ?? 'unknown'}`);
  }
  return res.sessionToken;
}

function makeRequest(url: string, options: { method?: string; token?: string; body?: unknown } = {}): NextRequest {
  const headers = new Headers();
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (options.token) {
    headers.set('cookie', `waims_session=${options.token}`);
  }
  return new NextRequest(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });
}

describe('P6-T02 Raw to Fine Service Flow API', () => {
  beforeEach(() => {
    defaultRawToFineEngine.clearForTesting();
  });

  afterEach(() => {
    defaultRawToFineEngine.resetAiPreAssessor();
  });

  it('exposes published fixed price list publicly and requires auth for orders', async () => {
    const publicRes = await listOrPriceList(
      makeRequest('http://localhost:3000/api/services/raw-to-fine?priceList=1')
    );
    expect(publicRes.status).toBe(200);
    const data = await publicRes.json();
    expect(data.priceList).toHaveLength(3);

    const unauthRes = await listOrPriceList(
      makeRequest('http://localhost:3000/api/services/raw-to-fine')
    );
    expect(unauthRes.status).toBe(401);
  });

  it('executes E2E DOCX upload -> confirm -> accept -> track -> signed PDF/DOCX/HTML delivery with A01 isolation', async () => {
    const customerToken = createSessionToken('rtf-cust@waims.test', 'Dr. Meera Nair', 'author');
    const otherToken = createSessionToken('rtf-other@waims.test', 'Dr. Intruder', 'author');
    const staffToken = createSessionToken('rtf-staff@waims.test', 'WAIMS Consultant', 'admin');

    // 1. Upload DOCX
    const createRes = await createOrder(
      makeRequest('http://localhost:3000/api/services/raw-to-fine', {
        method: 'POST',
        token: customerToken,
        body: {
          title: 'Climate Resilience in Coastal India',
          fileName: 'coastal-climate.docx',
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          sizeBytes: 1_500_000,
          pageCount: 80,
          virusScanStatus: 'clean',
          currency: 'INR',
          buyerCountry: 'IN',
          buyerStateCode: '07'
        }
      })
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    const orderId = created.order.id as string;

    // A01: Other customer blocked with 403
    const forbiddenRes = await getOrder(
      makeRequest(`http://localhost:3000/api/services/raw-to-fine/${orderId}`, { token: otherToken }),
      { params: Promise.resolve({ id: orderId }) }
    );
    expect(forbiddenRes.status).toBe(403);

    // 2. Consultant confirms level & generates GST quote
    const confirmRes = await patchOrder(
      makeRequest(`http://localhost:3000/api/services/raw-to-fine/${orderId}`, {
        method: 'PATCH',
        token: staffToken,
        body: {
          action: 'confirm_level',
          confirmedLevel: 'ready',
          confirmedPages: 80,
          consultantNotes: 'Clean manuscript ready for final proofing and typesetting.'
        }
      }),
      { params: Promise.resolve({ id: orderId }) }
    );
    expect(confirmRes.status).toBe(200);
    const confirmedJson = await confirmRes.json();
    expect(confirmedJson.order.status).toBe('quoted');
    expect(confirmedJson.order.quote.totalAmount).toBeGreaterThan(0);

    // 3. Customer accepts quote -> creates checkout payment
    const acceptRes = await acceptQuote(
      makeRequest(`http://localhost:3000/api/services/raw-to-fine/${orderId}/accept`, {
        method: 'POST',
        token: customerToken
      }),
      { params: Promise.resolve({ id: orderId }) }
    );
    expect(acceptRes.status).toBe(200);
    const acceptJson = await acceptRes.json();
    expect(acceptJson.checkoutUrl).toContain('http');
    expect(acceptJson.order.status).toBe('awaiting_payment');

    // 4. Staff attaches PDF, DOCX, HTML deliverables and marks delivered
    for (const del of [
      { format: 'pdf', fileName: 'coastal-climate-final.pdf', sizeBytes: 1_900_000 },
      { format: 'docx', fileName: 'coastal-climate-final.docx', sizeBytes: 1_450_000 },
      { format: 'html', fileName: 'coastal-climate-final.html', sizeBytes: 420_000 }
    ]) {
      const upRes = await attachDeliverable(
        makeRequest(`http://localhost:3000/api/services/raw-to-fine/${orderId}/deliverables`, {
          method: 'POST',
          token: staffToken,
          body: del
        }),
        { params: Promise.resolve({ id: orderId }) }
      );
      expect(upRes.status).toBe(201);
    }

    const deliverRes = await patchOrder(
      makeRequest(`http://localhost:3000/api/services/raw-to-fine/${orderId}`, {
        method: 'PATCH',
        token: staffToken,
        body: { action: 'track', status: 'delivered', note: 'Delivered all 3 formats.' }
      }),
      { params: Promise.resolve({ id: orderId }) }
    );
    expect(deliverRes.status).toBe(200);

    // 5. Customer fetches signed deliverable links & verifies one
    const linksRes = await getDeliverables(
      makeRequest(`http://localhost:3000/api/services/raw-to-fine/${orderId}/deliverables`, {
        token: customerToken
      }),
      { params: Promise.resolve({ id: orderId }) }
    );
    expect(linksRes.status).toBe(200);
    const linksJson = await linksRes.json();
    expect(linksJson.deliverables).toHaveLength(3);

    const signedPath = linksJson.deliverables[0].downloadUrl as string;
    const verifyRes = await getDeliverables(
      makeRequest(`http://localhost:3000${signedPath}`, { token: customerToken }),
      { params: Promise.resolve({ id: orderId }) }
    );
    expect(verifyRes.status).toBe(200);
    const verifiedJson = await verifyRes.json();
    expect(verifiedJson.verified).toBe(true);

    // 6. Optional handoff to publishing
    const handoffRes = await patchOrder(
      makeRequest(`http://localhost:3000/api/services/raw-to-fine/${orderId}`, {
        method: 'PATCH',
        token: customerToken,
        body: { action: 'handoff', targetBookId: 'book-coastal-2026' }
      }),
      { params: Promise.resolve({ id: orderId }) }
    );
    expect(handoffRes.status).toBe(200);
    const handoffJson = await handoffRes.json();
    expect(handoffJson.order.status).toBe('handed_off_to_publishing');
  });
});
