'use server';

import { defaultConsultationBookingStore, DEFAULT_CONSULTATION_HOST_ID } from '@waims/db';
import { z } from 'zod';
import { getSessionUser } from '../../../lib/session';

/*
 * Consultation booking. Slots come from the host's availability; a booking is accepted only for a
 * slot the store currently offers (no arbitrary times), signed-in users only, double-booking guarded
 * by the store. Generic messages only.
 */
export interface Slot { startUtc: string; endUtc: string; displayLocal: string }
export interface BookState { ok: boolean; message: string; signIn?: boolean }

const day = (d: Date) => d.toISOString().slice(0, 10);

export async function getSlotsAction(): Promise<{ slots: Slot[]; signedIn: boolean }> {
  const now = new Date(), to = new Date(now.getTime() + 14 * 86_400_000);
  let slots: Slot[] = [];
  try {
    slots = defaultConsultationBookingStore
      .getAvailableSlots({ hostId: DEFAULT_CONSULTATION_HOST_ID, fromDate: day(now), toDate: day(to), timezone: 'Asia/Kolkata' })
      .filter((s) => Date.parse(s.startUtc) > now.getTime() + 2 * 3_600_000) // at least 2 h ahead
      .slice(0, 120)
      .map((s) => ({ startUtc: s.startUtc, endUtc: s.endUtc, displayLocal: s.displayLocal }));
  } catch { slots = []; }
  return { slots, signedIn: !!(await getSessionUser()) };
}

export async function bookAction(_: BookState, form: FormData): Promise<BookState> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: 'Please sign in to book a session.', signIn: true };
  const parsed = z.object({ startUtc: z.string().datetime({ offset: true }), notes: z.string().trim().max(1000).optional() })
    .safeParse({ startUtc: form.get('startUtc'), notes: String(form.get('notes') ?? '') || undefined });
  if (!parsed.success) return { ok: false, message: 'Choose a time first.' };
  const { slots } = await getSlotsAction();
  const slot = slots.find((s) => s.startUtc === parsed.data.startUtc);
  if (!slot) return { ok: false, message: 'That time is no longer available. Please pick another.' };
  try {
    defaultConsultationBookingStore.createBooking(
      { hostId: DEFAULT_CONSULTATION_HOST_ID, type: 'publishing_consultation', startUtc: slot.startUtc, endUtc: slot.endUtc, guestTimezone: 'Asia/Kolkata', notes: parsed.data.notes, requireMeetLink: true },
      { id: user.id, email: user.email, name: user.name },
    );
  } catch (e) {
    const code = (e as { code?: string })?.code;
    return { ok: false, message: code === 'SLOT_UNAVAILABLE' ? 'Someone just booked that time. Please pick another.' : 'Booking failed. Please try again.' };
  }
  return { ok: true, message: `Booked for ${slot.displayLocal}. We will email you the video link.` };
}
