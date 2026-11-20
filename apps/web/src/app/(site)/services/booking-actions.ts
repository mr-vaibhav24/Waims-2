'use server';

import { defaultConsultationBookingStore, routeConsultationHost } from '@waims/db';
import { BookingTypeSchema } from '@waims/types';
import { z } from 'zod';
import { getSessionUser } from '../../../lib/session';

/*
 * Consultation booking. Slots come from the host's availability; a booking is accepted only for a
 * slot the store currently offers (no arbitrary times), signed-in users only, double-booking guarded
 * by the store.
 */
export interface Slot {
  startUtc: string;
  endUtc: string;
  displayLocal: string;
}

export interface BookState {
  ok: boolean;
  message: string;
  signIn?: boolean;
  isFree?: boolean;
  bookingId?: string;
  icsContent?: string;
}

const day = (d: Date) => d.toISOString().slice(0, 10);
const safeType = (t: unknown) => BookingTypeSchema.catch('publishing_consultation').parse(t);
const safeTz = (tz: unknown) => { try { const s = String(tz); new Intl.DateTimeFormat('en', { timeZone: s }); return s.length <= 64 ? s : 'Asia/Kolkata'; } catch { return 'Asia/Kolkata'; } };

export async function getSlotsAction(
  type: string = 'publishing_consultation',
  timezone: string = 'Asia/Kolkata'
): Promise<{ slots: Slot[]; signedIn: boolean; hostId: string; isFree: boolean }> {
  type = safeType(type);
  timezone = safeTz(timezone);
  const hostId = routeConsultationHost(type);
  const now = new Date();
  const to = new Date(now.getTime() + 14 * 86_400_000);
  let slots: Slot[];

  try {
    slots = defaultConsultationBookingStore
      .getAvailableSlots({
        hostId,
        fromDate: day(now),
        toDate: day(to),
        timezone,
      })
      .filter((s) => Date.parse(s.startUtc) > now.getTime() + 2 * 3_600_000) // at least 2 h ahead
      .slice(0, 120)
      .map((s) => ({ startUtc: s.startUtc, endUtc: s.endUtc, displayLocal: s.displayLocal }));
  } catch {
    slots = [];
  }

  const user = await getSessionUser();
  const eligibility = user
    ? defaultConsultationBookingStore.checkFirstCallFree(user.email, type)
    : { isFree: true, feePaise: 0 };

  return {
    slots,
    signedIn: !!user,
    hostId,
    isFree: eligibility.isFree,
  };
}

export async function bookAction(_: BookState, form: FormData): Promise<BookState> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: 'Please sign in to book a session.', signIn: true };

  const type = safeType(form.get('type'));
  const hostId = routeConsultationHost(type);
  const timezone = safeTz(form.get('timezone') || 'Asia/Kolkata');
  const fileRef = String(form.get('fileRef') || '').trim().slice(0, 300);

  const parsed = z
    .object({
      startUtc: z.string().datetime({ offset: true }),
      notes: z.string().trim().max(1000).optional(),
    })
    .safeParse({
      startUtc: form.get('startUtc'),
      notes: String(form.get('notes') ?? '') || undefined,
    });

  if (!parsed.success) return { ok: false, message: 'Choose a time slot first.' };

  const { slots, isFree } = await getSlotsAction(type, timezone);
  const slot = slots.find((s) => s.startUtc === parsed.data.startUtc);
  if (!slot) return { ok: false, message: 'That time is no longer available. Please pick another.' };

  const fullNotes = [
    parsed.data.notes,
    fileRef ? `Attached Manuscript / Document: ${fileRef}` : null,
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const booking = defaultConsultationBookingStore.createBooking(
      {
        hostId,
        type,
        startUtc: slot.startUtc,
        endUtc: slot.endUtc,
        guestTimezone: timezone,
        notes: fullNotes || undefined,
        requireMeetLink: true,
      },
      { id: user.id, email: user.email, name: user.name }
    );

    const promoNotice = isFree ? ' (First Call Free applied!)' : '';
    return {
      ok: true,
      message: `Booked for ${slot.displayLocal}${promoNotice}. Video consultation details and calendar invite have been sent to ${user.email}.`,
      isFree,
      bookingId: booking.id,
      icsContent: booking.icsContent,
    };
  } catch (e) {
    const code = (e as { code?: string })?.code;
    return {
      ok: false,
      message:
        code === 'SLOT_UNAVAILABLE'
          ? 'Someone just booked that time. Please pick another.'
          : 'Booking failed. Please try again.',
    };
  }
}
