import { describe, it, expect, beforeEach } from 'vitest';
import {
  defaultConsultationBookingStore,
  routeConsultationHost,
  DEFAULT_CONSULTATION_HOST_ID,
} from '@waims/db';

describe('P6-T01: Unified consultation booking and service routing', () => {
  beforeEach(() => {
    // Clear in-memory bookings
    const store = defaultConsultationBookingStore as unknown as {
      bookingsById: Map<string, unknown>;
    };
    if (store.bookingsById) {
      store.bookingsById.clear();
    }
  });

  it('P6-T01-S2: correctly routes consultation categories to specialized host desks', () => {
    expect(routeConsultationHost('raw_to_fine')).toBe('waims-raw-to-fine');
    expect(routeConsultationHost('website_development')).toBe('waims-tech-consulting');
    expect(routeConsultationHost('institution_demo')).toBe('waims-institutional-desk');
    expect(routeConsultationHost('publishing_consultation')).toBe('waims-editorial-desk');
    expect(routeConsultationHost('unknown_custom_service')).toBe(DEFAULT_CONSULTATION_HOST_ID);
  });

  it('P6-T01-S3: enforces "First Call Free" rule per user per service category', () => {
    const userEmail = 'scholar.priya@university.ac.in';

    // 1. First call for raw_to_fine should be 100% free
    const firstCheck = defaultConsultationBookingStore.checkFirstCallFree(userEmail, 'raw_to_fine');
    expect(firstCheck.isFree).toBe(true);
    expect(firstCheck.feePaise).toBe(0);

    // 2. Book a session
    const futureStart = new Date(Date.now() + 86400000 * 2);
    const futureEnd = new Date(futureStart.getTime() + 1800000);
    const booking = defaultConsultationBookingStore.createBooking(
      {
        hostId: 'waims-raw-to-fine',
        type: 'raw_to_fine',
        startUtc: futureStart.toISOString(),
        endUtc: futureEnd.toISOString(),
        guestTimezone: 'Asia/Kolkata',
        notes: 'Pre-assessment for 120-page thesis on NLP.\n\nAttached Manuscript: https://drive.google.com/sample',
      },
      { id: 'user-priya-1', email: userEmail, name: 'Dr. Priya' }
    );
    expect(booking.id).toBeDefined();
    expect(booking.notes).toContain('Attached Manuscript');

    // 3. Second check for same category is now paid (₹1,499)
    const secondCheck = defaultConsultationBookingStore.checkFirstCallFree(userEmail, 'raw_to_fine');
    expect(secondCheck.isFree).toBe(false);
    expect(secondCheck.feePaise).toBe(149900);

    // 4. However, first call for a DIFFERENT category (e.g. website_development) remains free!
    const differentCategoryCheck = defaultConsultationBookingStore.checkFirstCallFree(
      userEmail,
      'website_development'
    );
    expect(differentCategoryCheck.isFree).toBe(true);
    expect(differentCategoryCheck.feePaise).toBe(0);
  });

  it('P6-T01-S1: computes available slots and generates calendar invite with ICS attachment', () => {
    const fromDate = new Date().toISOString().slice(0, 10);
    const toDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

    const slots = defaultConsultationBookingStore.getAvailableSlots({
      hostId: 'waims-tech-consulting',
      fromDate,
      toDate,
      timezone: 'Asia/Kolkata',
    });

    expect(Array.isArray(slots)).toBe(true);
    expect(slots.length).toBeGreaterThan(0);
    const firstSlot = slots[0];
    expect(firstSlot?.startUtc).toBeDefined();
    expect(firstSlot?.displayLocal).toBeDefined();

    // Booking a slot generates ICS content
    const booked = defaultConsultationBookingStore.createBooking(
      {
        hostId: 'waims-tech-consulting',
        type: 'website_development',
        startUtc: firstSlot!.startUtc,
        endUtc: firstSlot!.endUtc,
        guestTimezone: 'Asia/Kolkata',
        notes: 'Discussion on faculty profile template customization.',
        requireMeetLink: true,
      },
      { id: 'user-tech-1', email: 'tech.lead@institution.edu', name: 'Lead Architect' }
    );

    expect(booked.icsContent).toContain('BEGIN:VCALENDAR');
    expect(booked.icsContent).toContain('WAIMS website development');
    expect(booked.status).toBe('confirmed');
    expect(booked.reminders).toHaveLength(2);
  });
});
