import { describe, it, expect, beforeEach } from 'vitest';
import { EmailChannelAdapter } from '../notifications/email';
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

  it('R10: dispatches booking confirmation email with .ics, scheduled reminders, and cancellation notice', async () => {
    EmailChannelAdapter.reset();

    const startUtc = '2026-12-14T05:00:00.000Z'; // Monday 10:30 IST
    const endUtc = '2026-12-14T05:30:00.000Z';
    const guest = { id: 'guest-r10', email: 'scholar-r10@example.test', name: 'Dr. Scholar' };

    // 1. Create booking -> dispatches confirmation email
    const booking = bookings.createBooking(
      {
        hostId: DEFAULT_CONSULTATION_HOST_ID,
        type: 'publishing_consultation',
        startUtc,
        endUtc,
        notes: 'Discussion on monograph indexing.',
      },
      guest
    );

    // Allow async notification promise to flush
    await new Promise((r) => setTimeout(r, 20));

    expect(booking.status).toBe('confirmed');
    expect(booking.icsContent).toContain('BEGIN:VCALENDAR');
    expect(booking.icsContent).toContain('SUMMARY:WAIMS publishing consultation');
    expect(booking.icsContent).toContain('UID:');

    const emails = EmailChannelAdapter.getSentEmails();
    expect(emails.length).toBeGreaterThanOrEqual(1);
    const confirmEmail = emails.find((e) => e.recipient === guest.email && e.subject.includes('Confirmed'));
    expect(confirmEmail).toBeDefined();

    // 2. Scheduled reminders: 24h before and 1h before
    // Simulate time advancing to 2h before the event (24h reminder is due, 1h is not)
    const twoHoursBefore = Date.parse(startUtc) - 2 * 3600 * 1000;
    const dispatched1 = await bookings.dispatchDueReminders({ nowMs: twoHoursBefore });
    expect(dispatched1).toHaveLength(1);
    expect(dispatched1[0].offsetHours).toBe(24);

    const reminderEmails = EmailChannelAdapter.getSentEmails().filter((e) => e.subject.includes('Reminder'));
    expect(reminderEmails).toHaveLength(1);

    // Simulate time advancing to 30 mins before the event (1h reminder is now due)
    const thirtyMinsBefore = Date.parse(startUtc) - 30 * 60 * 1000;
    const dispatched2 = await bookings.dispatchDueReminders({ nowMs: thirtyMinsBefore });
    expect(dispatched2).toHaveLength(1);
    expect(dispatched2[0].offsetHours).toBe(1);

    // Running again without time advance dispatches 0 (idempotent / already sent)
    const dispatched3 = await bookings.dispatchDueReminders({ nowMs: thirtyMinsBefore });
    expect(dispatched3).toHaveLength(0);

    // 3. Cancel booking -> dispatches cancellation email
    const cancelled = bookings.cancelBooking(booking.id, { id: guest.id, role: 'author' }, 'Schedule conflict');
    await new Promise((r) => setTimeout(r, 20));
    expect(cancelled?.status).toBe('cancelled');

    const cancelEmails = EmailChannelAdapter.getSentEmails().filter((e) => e.subject.includes('Cancelled'));
    expect(cancelEmails).toHaveLength(1);
    expect(cancelEmails[0].recipient).toBe(guest.email);
  });
});
