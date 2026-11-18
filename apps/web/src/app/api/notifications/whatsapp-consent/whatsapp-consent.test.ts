import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultWhatsAppConsentStore } from '@waims/db';
import { GET, PUT, DELETE } from './route';

function makeRequest(
  method: string,
  options?: { cookie?: string; body?: unknown; ip?: string }
): NextRequest {
  const headers = new Headers();
  if (options?.body !== undefined) headers.set('content-type', 'application/json');
  if (options?.ip) headers.set('x-forwarded-for', options.ip);
  if (options?.cookie) headers.set('cookie', `waims_session=${options.cookie}`);

  return new NextRequest('http://localhost:3000/api/notifications/whatsapp-consent', {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined
  });
}

describe('API /api/notifications/whatsapp-consent (P6-T06)', () => {
  let sessionToken: string;
  let seq = 0;

  beforeEach(async () => {
    seq += 1;
    defaultWhatsAppConsentStore.reset();
    const email = `wa-user-${seq}-${Date.now()}@example.edu`;

    await defaultAuthEngine.register({
      email,
      password: 'Password123!',
      name: 'WhatsApp User',
      role: 'author'
    });
    const login = await defaultAuthEngine.login({
      email,
      password: 'Password123!'
    });
    sessionToken = login.sessionToken!;
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await GET(makeRequest('GET', { ip: '198.51.100.1' }));
    expect(res.status).toBe(401);
  });

  it('returns opted-out default, allows DPDP opt-in with E.164 phone, and supports withdrawal via DELETE', async () => {
    const getRes = await GET(makeRequest('GET', { cookie: sessionToken, ip: '198.51.100.2' }));
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get('cache-control')).toBe('no-store');
    const initial = await getRes.json();
    expect(initial.consent.optedIn).toBe(false);

    // Invalid phone number rejected with 400
    const badRes = await PUT(
      makeRequest('PUT', {
        cookie: sessionToken,
        ip: '198.51.100.2',
        body: { optedIn: true, phoneE164: '9876543210' }
      })
    );
    expect(badRes.status).toBe(400);

    // Valid opt-in
    const putRes = await PUT(
      makeRequest('PUT', {
        cookie: sessionToken,
        ip: '198.51.100.2',
        body: {
          optedIn: true,
          phoneE164: '+919876543210',
          quietHoursEnabled: true,
          quietHoursStart: '22:00',
          quietHoursEnd: '08:00',
          timezone: 'Asia/Kolkata'
        }
      })
    );
    expect(putRes.status).toBe(200);
    const updated = await putRes.json();
    expect(updated.consent.optedIn).toBe(true);
    expect(updated.consent.phoneE164).toBe('+919876543210');

    // Withdrawal via DELETE
    const delRes = await DELETE(
      makeRequest('DELETE', { cookie: sessionToken, ip: '198.51.100.2' })
    );
    expect(delRes.status).toBe(200);
    const withdrawn = await delRes.json();
    expect(withdrawn.consent.optedIn).toBe(false);
    expect(withdrawn.consent.consentWithdrawnAt).toBeTruthy();
  });
});
