'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { DEFAULT_CONSULTATION_HOST_ID, defaultConsultationBookingStore } from '@waims/db';
import { can, type UserRole } from '@waims/types';
import { getPanelAccess } from '../../../components/panel/guard';

/* Consultation availability (P5-T03 / scheduling extras): weekly hours, slot length, buffer, days off. */
export interface AvState { ok: boolean; message: string }

async function staff() {
  const a = await getPanelAccess();
  if (a.redirectTo) redirect(a.redirectTo);
  const u = { id: a.user.id, role: a.user.role as UserRole };
  return can(u, 'admin.settings.manage') ? u : null;
}

export async function saveAvailabilityAction(_: AvState, form: FormData): Promise<AvState> {
  if (!(await staff())) return { ok: false, message: 'Not allowed.' };
  const windows = [0, 1, 2, 3, 4, 5, 6].flatMap((d) => {
    if (form.get(`on-${d}`) !== 'on') return [];
    const startTime = String(form.get(`start-${d}`) ?? ''); const endTime = String(form.get(`end-${d}`) ?? '');
    return /^\d{2}:\d{2}$/.test(startTime) && /^\d{2}:\d{2}$/.test(endTime) && startTime < endTime ? [{ dayOfWeek: d, startTime, endTime }] : [];
  });
  if (windows.length === 0) return { ok: false, message: 'Open at least one day, with a start time before the end time.' };
  const blackoutDates = String(form.get('blackout') ?? '').split(',').map((s) => s.trim()).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s)).slice(0, 120);
  try {
    defaultConsultationBookingStore.setHostAvailability({
      hostId: DEFAULT_CONSULTATION_HOST_ID, timezone: String(form.get('timezone') ?? 'Asia/Kolkata'),
      slotDurationMinutes: Number(form.get('slot') ?? 30), bufferMinutes: Number(form.get('buffer') ?? 10), windows, blackoutDates,
    });
  } catch { return { ok: false, message: 'Could not save. Check the time zone and times.' }; }
  revalidatePath('/admin/consultations'); revalidatePath('/services/consultation');
  return { ok: true, message: 'Saved. New times are bookable right away.' };
}

export async function cancelBookingAction(_: AvState, form: FormData): Promise<AvState> {
  const u = await staff();
  if (!u) return { ok: false, message: 'Not allowed.' };
  try { defaultConsultationBookingStore.cancelBooking(String(form.get('id') ?? ''), u); } catch { return { ok: false, message: 'Could not cancel.' }; }
  revalidatePath('/admin/consultations');
  return { ok: true, message: 'Booking cancelled.' };
}
