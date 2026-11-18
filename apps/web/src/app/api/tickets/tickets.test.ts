import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultEventTicketingEngine, EmailChannelAdapter } from '@waims/db';
import { GET as listTypes, POST as createType } from './types/route';
import { POST as checkout } from './checkout/route';
import { GET as getTicket } from './[id]/route';
import { POST as checkIn } from './checkin/route';

function makeReq(url: string, method: string, options?: { cookie?: string; body?: unknown }): NextRequest {
  const headers = new Headers();
  if (options?.body !== undefined) headers.set('content-type', 'application/json');
  headers.set('x-forwarded-for', '198.51.100.80');
  if (options?.cookie) headers.set('cookie', `waims_session=${options.cookie}`);
  return new NextRequest(url, {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined
  });
}

describe('API /api/tickets (P5-T07 E2E)', () => {
  let adminToken: string;
  let staffToken: string;
  let buyerToken: string;
  let seq = 0;

  beforeEach(async () => {
    seq += 1;
    defaultEventTicketingEngine.reset();
    EmailChannelAdapter.reset();

    const suffix = `${seq}-${Date.now()}`;
    const regUser = async (prefix: string, role: 'super_admin' | 'broadcast_media' | 'reader') => {
      const email = `${prefix}-${suffix}@example.com`;
      await defaultAuthEngine.register({
        email,
        password: 'Password123!',
        name: `${prefix} User`,
        role
      });
      const login = await defaultAuthEngine.login({ email, password: 'Password123!' });
      return login.sessionToken!;
    };

    adminToken = await regUser('tkt-admin', 'super_admin');
    staffToken = await regUser('tkt-staff', 'broadcast_media');
    buyerToken = await regUser('tkt-buyer', 'reader');
  });

  it('creates ticket type, allows open purchase, issues signed QR, enforces staff-only one-time check-in', async () => {
    const createRes = await createType(
      makeReq('http://localhost:3000/api/tickets/types', 'POST', {
        cookie: adminToken,
        body: {
          eventId: 'evt-2026',
          name: 'Visitor Pass',
          tier: 'general',
          priceInr: 500,
          priceUsd: 8,
          capacity: 20
        }
      })
    );
    expect(createRes.status).toBe(201);
    const { ticketType } = await createRes.json();

    // Public list works without auth
    const listRes = await listTypes(makeReq('http://localhost:3000/api/tickets/types?eventId=evt-2026', 'GET'));
    expect(listRes.status).toBe(200);
    const listed = await listRes.json();
    expect(listed.ticketTypes).toHaveLength(1);

    // Buy ticket
    const buyRes = await checkout(
      makeReq('http://localhost:3000/api/tickets/checkout', 'POST', {
        cookie: buyerToken,
        body: {
          ticketTypeId: ticketType.id,
          quantity: 1,
          currency: 'INR',
          attendeeName: 'Open Guest',
          attendeeEmail: 'guest@example.com'
        }
      })
    );
    expect(buyRes.status).toBe(201);
    const bought = await buyRes.json();
    const ticketId = bought.tickets[0].id as string;

    // Simulate payment webhook confirmation
    const confirmed = await defaultEventTicketingEngine.confirmOrderPayment(bought.orderId);
    const qrToken = confirmed[0].qrToken!;

    // Owner fetches wallet HTML pass
    const passRes = await getTicket(
      makeReq(`http://localhost:3000/api/tickets/${ticketId}?format=html`, 'GET', { cookie: buyerToken }),
      { params: Promise.resolve({ id: ticketId }) }
    );
    expect(passRes.status).toBe(200);
    expect(passRes.headers.get('content-security-policy')).toContain('sandbox');

    // Reader cannot check in -> 403
    const badStaffRes = await checkIn(
      makeReq('http://localhost:3000/api/tickets/checkin', 'POST', {
        cookie: buyerToken,
        body: { qrToken }
      })
    );
    expect(badStaffRes.status).toBe(403);

    // Staff check-in succeeds once, fails on replay with 409
    const okCheckIn = await checkIn(
      makeReq('http://localhost:3000/api/tickets/checkin', 'POST', {
        cookie: staffToken,
        body: { qrToken }
      })
    );
    expect(okCheckIn.status).toBe(200);

    const replayCheckIn = await checkIn(
      makeReq('http://localhost:3000/api/tickets/checkin', 'POST', {
        cookie: staffToken,
        body: { qrToken }
      })
    );
    expect(replayCheckIn.status).toBe(409);
  });
});
