import { describe, it, expect, beforeEach } from 'vitest';
import {
  ConsultationBookingStore,
  DEFAULT_CONSULTATION_HOST_ID,
  PublicEventStore,
  SchedulingStoreError,
} from './index';

describe('Queue v6 #7: PublicEventStore & ConsultationBookingStore', () => {
  let events: PublicEventStore;
  let bookings: ConsultationBookingStore;

  beforeEach(() => {
    events = new PublicEventStore();
    bookings = new ConsultationBookingStore();
  });

  it('lists only upcoming published events to public and hides drafts/past events', () => {
    const futureStart = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const futureEnd = new Date(Date.now() + 7 * 86_400_000 + 3_600_000).toISOString();
    const pastStart = new Date(Date.now() - 10 * 86_400_000).toISOString();
    const pastEnd = new Date(Date.now() - 9 * 86_400_000).toISOString();

    events.create(
      {
        slug: 'annual-summit-2026',
        title: 'WAIMS Annual Academic Summit',
        summary: 'Keynotes and author awards.',
        status: 'published',
        startsAt: futureStart,
        endsAt: futureEnd,
      },
      'admin-1'
    );
    events.create(
      {
        slug: 'draft-symposium',
        title: 'Internal Draft Symposium',
        summary: 'Not yet public.',
        status: 'draft',
        startsAt: futureStart,
        endsAt: futureEnd,
      },
      'admin-1'
    );
    events.create(
      {
        slug: 'past-webinar',
        title: 'Completed Webinar',
        summary: 'Already finished.',
        status: 'published',
        startsAt: pastStart,
        endsAt: pastEnd,
      },
      'admin-1'
    );

    const upcoming = events.listPublicUpcoming();
    expect(upcoming.map((e) => e.slug)).toEqual(['annual-summit-2026']);
    expect(events.getBySlug('draft-symposium', false)).toBeNull();
    expect(events.getBySlug('draft-symposium', true)?.slug).toBe('draft-symposium');
  });

  it('computes Asia/Kolkata slots accurately, prevents double-booking, and releases slot on cancel', async () => {
    // 2026-12-07 is a Monday
    const slots = bookings.getAvailableSlots({
      hostId: DEFAULT_CONSULTATION_HOST_ID,
      fromDate: '2026-12-07',
      toDate: '2026-12-07',
      timezone: 'Asia/Kolkata',
    });
    expect(slots.length).toBeGreaterThan(5);
    // First slot is 10:00 IST == 04:30 UTC
    expect(slots[0].startUtc).toBe('2026-12-07T04:30:00.000Z');
    expect(slots[0].endUtc).toBe('2026-12-07T05:00:00.000Z');

    // Concurrent booking attempts on the exact same slot -> exactly 1 succeeds, 1 throws 409
    const attempts = await Promise.allSettled([
      Promise.resolve().then(() =>
        bookings.createBooking(
          {
            hostId: DEFAULT_CONSULTATION_HOST_ID,
            type: 'publishing_consultation',
            startUtc: slots[0].startUtc,
            endUtc: slots[0].endUtc,
            guestTimezone: 'Asia/Kolkata',
          },
          { id: 'u1', email: 'u1@example.test', name: 'Guest 1' }
        )
      ),
      Promise.resolve().then(() =>
        bookings.createBooking(
          {
            hostId: DEFAULT_CONSULTATION_HOST_ID,
            type: 'publishing_consultation',
            startUtc: slots[0].startUtc,
            endUtc: slots[0].endUtc,
            guestTimezone: 'Asia/Kolkata',
          },
          { id: 'u2', email: 'u2@example.test', name: 'Guest 2' }
        )
      ),
    ]);

    const succeeded = attempts.filter((r) => r.status === 'fulfilled');
    const rejected = attempts.filter((r) => r.status === 'rejected');
    expect(succeeded).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(((rejected[0] as PromiseRejectedResult).reason as SchedulingStoreError).status).toBe(409);

    const created = (succeeded[0] as PromiseFulfilledResult<ReturnType<typeof bookings.createBooking>>).value;
    // Slot is no longer available
    const afterBook = bookings.getAvailableSlots({
      hostId: DEFAULT_CONSULTATION_HOST_ID,
      fromDate: '2026-12-07',
      toDate: '2026-12-07',
    });
    expect(afterBook.some((s) => s.startUtc === slots[0].startUtc)).toBe(false);

    // Other user cannot cancel (returns null -> 404)
    expect(bookings.cancelBooking(created.id, { id: 'stranger', role: 'reader' })).toBeNull();

    // Owner cancels -> slot becomes available again
    const cancelled = bookings.cancelBooking(created.id, { id: created.guestId, role: 'author' }, 'Rescheduling');
    expect(cancelled?.status).toBe('cancelled');
    const afterCancel = bookings.getAvailableSlots({
      hostId: DEFAULT_CONSULTATION_HOST_ID,
      fromDate: '2026-12-07',
      toDate: '2026-12-07',
    });
    expect(afterCancel.some((s) => s.startUtc === slots[0].startUtc)).toBe(true);
  });
});
