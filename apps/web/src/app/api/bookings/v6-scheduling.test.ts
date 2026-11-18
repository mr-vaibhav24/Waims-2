import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  DEFAULT_CONSULTATION_HOST_ID,
  defaultAuthEngine,
  defaultConsultationBookingStore,
  defaultPublicEventStore,
} from '@waims/db';
import { GET as listEvents, POST as createEvent } from '../events/route';
import { GET as getEvent, PATCH as patchEvent } from '../events/[slug]/route';
import { GET as getSlots } from './slots/route';
import { POST as createBooking } from './route';
import { POST as cancelBooking } from './[id]/cancel/route';

function signIn(name: string, email: string, role: 'author' | 'admin' = 'author'): string {
  defaultAuthEngine.register({ name, email, password: 'Str0ng!Passw0rd#2026', role });
  const res = defaultAuthEngine.login({ email, password: 'Str0ng!Passw0rd#2026' });
  if (!res.success || !res.sessionToken) throw new Error('test login failed');
  return res.sessionToken;
}

function makeReq(url: string, init: { method?: string; token?: string; body?: unknown } = {}): NextRequest {
  const headers = new Headers();
  if (init.token) headers.set('cookie', `waims_session=${init.token}`);
  if (init.body !== undefined) headers.set('content-type', 'application/json');
  return new NextRequest(url, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

describe('Queue v6 #7: /api/events and /api/bookings HTTP routes', () => {
  const stamp = Date.now();
  let authorToken: string;
  let otherAuthorToken: string;
  let adminToken: string;

  beforeEach(() => {
    defaultPublicEventStore.clear();
    defaultConsultationBookingStore.clear();
    authorToken = signIn('Author One', `sched-a-${stamp}-${Math.random()}@example.test`, 'author');
    otherAuthorToken = signIn('Author Two', `sched-b-${stamp}-${Math.random()}@example.test`, 'author');
    adminToken = signIn('Admin Staff', `sched-admin-${stamp}-${Math.random()}@example.test`, 'admin');
  });

  it('enforces staff-only event creation/update and hides draft events from public', async () => {
    const start = new Date(Date.now() + 86_400_000).toISOString();
    const end = new Date(Date.now() + 90_000_000).toISOString();

    const forbidden = await createEvent(
      makeReq('http://localhost/api/events', {
        method: 'POST',
        token: authorToken,
        body: { slug: 'blocked', title: 'Blocked', summary: 'Not staff', startsAt: start, endsAt: end },
      })
    );
    expect(forbidden.status).toBe(403);

    const created = await createEvent(
      makeReq('http://localhost/api/events', {
        method: 'POST',
        token: adminToken,
        body: {
          slug: 'book-launch-2026',
          title: 'Autumn Monograph Launch',
          summary: 'Public launch webinar.',
          status: 'draft',
          startsAt: start,
          endsAt: end,
        },
      })
    );
    expect(created.status).toBe(201);

    // Public cannot see draft event -> 404
    const pubDraft = await getEvent(
      makeReq('http://localhost/api/events/book-launch-2026'),
      { params: Promise.resolve({ slug: 'book-launch-2026' }) }
    );
    expect(pubDraft.status).toBe(404);

    // Staff publishes event -> visible publicly
    const patched = await patchEvent(
      makeReq('http://localhost/api/events/book-launch-2026', {
        method: 'PATCH',
        token: adminToken,
        body: { status: 'published' },
      }),
      { params: Promise.resolve({ slug: 'book-launch-2026' }) }
    );
    expect(patched.status).toBe(200);

    const pubList = await listEvents(makeReq('http://localhost/api/events'));
    expect((await pubList.json()).events).toHaveLength(1);
  });

  it('books slots, rejects double-booking with 409, and enforces owner/staff 404 on cancel', async () => {
    const slotRes = await getSlots(
      makeReq(`http://localhost/api/bookings/slots?hostId=${DEFAULT_CONSULTATION_HOST_ID}&fromDate=2026-12-07&toDate=2026-12-07`)
    );
    expect(slotRes.status).toBe(200);
    const { slots } = await slotRes.json();
    expect(slots.length).toBeGreaterThan(0);

    const book1 = await createBooking(
      makeReq('http://localhost/api/bookings', {
        method: 'POST',
        token: authorToken,
        body: {
          hostId: DEFAULT_CONSULTATION_HOST_ID,
          type: 'publishing_consultation',
          startUtc: slots[0].startUtc,
          endUtc: slots[0].endUtc,
        },
      })
    );
    expect(book1.status).toBe(201);
    const { booking } = await book1.json();

    // Second booking for exact same slot -> 409 Conflict
    const book2 = await createBooking(
      makeReq('http://localhost/api/bookings', {
        method: 'POST',
        token: otherAuthorToken,
        body: {
          hostId: DEFAULT_CONSULTATION_HOST_ID,
          type: 'publishing_consultation',
          startUtc: slots[0].startUtc,
          endUtc: slots[0].endUtc,
        },
      })
    );
    expect(book2.status).toBe(409);

    // Non-owner cancel -> 404
    const badCancel = await cancelBooking(
      makeReq(`http://localhost/api/bookings/${booking.id}/cancel`, {
        method: 'POST',
        token: otherAuthorToken,
      }),
      { params: Promise.resolve({ id: booking.id }) }
    );
    expect(badCancel.status).toBe(404);

    // Owner cancel -> 200
    const goodCancel = await cancelBooking(
      makeReq(`http://localhost/api/bookings/${booking.id}/cancel`, {
        method: 'POST',
        token: authorToken,
        body: { reason: 'Conflict' },
      }),
      { params: Promise.resolve({ id: booking.id }) }
    );
    expect(goodCancel.status).toBe(200);
  });
});
