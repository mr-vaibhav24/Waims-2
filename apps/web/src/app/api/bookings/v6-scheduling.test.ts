import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  DEFAULT_CONSULTATION_HOST_ID,
  EmailChannelAdapter,
  defaultAuthEngine,
  defaultConsultationBookingStore,
  defaultPublicEventStore,
} from '@waims/db';
import { GET as listEvents, POST as createEvent } from '../events/route';
import { GET as getEvent, PATCH as patchEvent } from '../events/[slug]/route';
import { GET as listCategories, POST as addCategory } from '../events/[slug]/categories/route';
import { POST as publishEvent } from '../events/[slug]/publish/route';
import { POST as closeEvent } from '../events/[slug]/close/route';
import { GET as getSlots } from './slots/route';
import { GET as getAvailability, PUT as putAvailability } from './availability/route';
import { POST as createBooking } from './route';
import { POST as cancelBooking } from './[id]/cancel/route';
import { GET as getBookingIcs } from './[id]/ics/route';
import { POST as dispatchReminders } from './reminders/dispatch/route';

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

    // R10: Confirmation email sent with .ics
    const sentEmails = EmailChannelAdapter.getSentEmails();
    expect(sentEmails.some((e) => e.subject.includes('Confirmed'))).toBe(true);

    // R10: Reminder dispatch API (admin only)
    const slotStartMs = Date.parse(slots[0].startUtc);
    const remRes = await dispatchReminders(
      makeReq('http://localhost/api/bookings/reminders/dispatch', {
        method: 'POST',
        token: adminToken,
        body: { nowMs: slotStartMs - 2 * 3600 * 1000 },
      })
    );
    expect(remRes.status).toBe(200);
    const remData = await remRes.json();
    expect(remData.success).toBe(true);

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
    expect(EmailChannelAdapter.getSentEmails().some((e) => e.subject.includes('Cancelled'))).toBe(true);
  });

  it('supports ported event categories, publish/close lifecycle, booking .ics, and host availability', async () => {
    const start = new Date(Date.now() + 86_400_000).toISOString();
    const end = new Date(Date.now() + 90_000_000).toISOString();

    await createEvent(
      makeReq('http://localhost/api/events', {
        method: 'POST',
        token: adminToken,
        body: {
          slug: 'waims-awards-2026',
          title: 'WAIMS Annual Academic Awards',
          summary: 'National awards ceremony.',
          status: 'draft',
          startsAt: start,
          endsAt: end,
        },
      })
    );

    // Non-staff cannot add category -> 403
    const badCat = await addCategory(
      makeReq('http://localhost/api/events/waims-awards-2026/categories', {
        method: 'POST',
        token: authorToken,
        body: { name: 'Best Science Monograph', minQrateGrade: 'A' },
      }),
      { params: Promise.resolve({ slug: 'waims-awards-2026' }) }
    );
    expect(badCat.status).toBe(403);

    // Staff adds category
    const goodCat = await addCategory(
      makeReq('http://localhost/api/events/waims-awards-2026/categories', {
        method: 'POST',
        token: adminToken,
        body: { name: 'Best Science Monograph', minQrateGrade: 'A', maxNominees: 25 },
      }),
      { params: Promise.resolve({ slug: 'waims-awards-2026' }) }
    );
    expect(goodCat.status).toBe(201);

    // Draft categories hidden from public -> 404
    const hiddenCats = await listCategories(
      makeReq('http://localhost/api/events/waims-awards-2026/categories'),
      { params: Promise.resolve({ slug: 'waims-awards-2026' }) }
    );
    expect(hiddenCats.status).toBe(404);

    // Staff publishes via /publish -> categories visible publicly
    const pub = await publishEvent(
      makeReq('http://localhost/api/events/waims-awards-2026/publish', { method: 'POST', token: adminToken }),
      { params: Promise.resolve({ slug: 'waims-awards-2026' }) }
    );
    expect(pub.status).toBe(200);
    expect((await pub.json()).event.status).toBe('published');

    const visibleCats = await listCategories(
      makeReq('http://localhost/api/events/waims-awards-2026/categories'),
      { params: Promise.resolve({ slug: 'waims-awards-2026' }) }
    );
    expect(visibleCats.status).toBe(200);
    expect((await visibleCats.json()).categories).toHaveLength(1);

    // Staff closes via /close; re-publishing a closed event returns 409
    const closed = await closeEvent(
      makeReq('http://localhost/api/events/waims-awards-2026/close', { method: 'POST', token: adminToken }),
      { params: Promise.resolve({ slug: 'waims-awards-2026' }) }
    );
    expect(closed.status).toBe(200);
    expect((await closed.json()).event.status).toBe('closed');

    const reopenBlocked = await publishEvent(
      makeReq('http://localhost/api/events/waims-awards-2026/publish', { method: 'POST', token: adminToken }),
      { params: Promise.resolve({ slug: 'waims-awards-2026' }) }
    );
    expect(reopenBlocked.status).toBe(409);

    // Host availability GET + PUT (blocks non-staff non-host with 403)
    const availGet = await getAvailability(
      makeReq(`http://localhost/api/bookings/availability?hostId=${DEFAULT_CONSULTATION_HOST_ID}`)
    );
    expect(availGet.status).toBe(200);
    expect((await availGet.json()).availability.timezone).toBe('Asia/Kolkata');

    const availForbidden = await putAvailability(
      makeReq('http://localhost/api/bookings/availability', {
        method: 'PUT',
        token: authorToken,
        body: {
          hostId: DEFAULT_CONSULTATION_HOST_ID,
          timezone: 'Asia/Kolkata',
          slotDurationMinutes: 45,
          bufferMinutes: 15,
          windows: [{ dayOfWeek: 1, startTime: '09:00', endTime: '17:00' }],
        },
      })
    );
    expect(availForbidden.status).toBe(403);

    const availUpdated = await putAvailability(
      makeReq('http://localhost/api/bookings/availability', {
        method: 'PUT',
        token: adminToken,
        body: {
          hostId: DEFAULT_CONSULTATION_HOST_ID,
          timezone: 'Asia/Kolkata',
          slotDurationMinutes: 45,
          bufferMinutes: 15,
          windows: [{ dayOfWeek: 1, startTime: '09:00', endTime: '17:00' }],
        },
      })
    );
    expect(availUpdated.status).toBe(200);

    // Booking .ics export enforces A01 owner/staff 404 isolation
    const slotRes = await getSlots(
      makeReq(`http://localhost/api/bookings/slots?hostId=${DEFAULT_CONSULTATION_HOST_ID}&fromDate=2026-12-07&toDate=2026-12-07`)
    );
    const { slots } = await slotRes.json();
    const booked = await createBooking(
      makeReq('http://localhost/api/bookings', {
        method: 'POST',
        token: authorToken,
        body: {
          hostId: DEFAULT_CONSULTATION_HOST_ID,
          type: 'editorial_consultation',
          startUtc: slots[0].startUtc,
          endUtc: slots[0].endUtc,
        },
      })
    );
    const { booking } = await booked.json();

    const strangerIcs = await getBookingIcs(
      makeReq(`http://localhost/api/bookings/${booking.id}/ics`, { token: otherAuthorToken }),
      { params: Promise.resolve({ id: booking.id }) }
    );
    expect(strangerIcs.status).toBe(404);

    const ownerIcs = await getBookingIcs(
      makeReq(`http://localhost/api/bookings/${booking.id}/ics`, { token: authorToken }),
      { params: Promise.resolve({ id: booking.id }) }
    );
    expect(ownerIcs.status).toBe(200);
    expect(ownerIcs.headers.get('content-type')).toContain('text/calendar');
    expect(await ownerIcs.text()).toContain('BEGIN:VCALENDAR');
  });
});
