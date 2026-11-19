import crypto from 'node:crypto';
import {
  AvailableSlotsQuerySchema,
  CreateBookingRequestSchema,
  HostAvailabilityRuleSchema,
  type AvailableSlotsQuery,
  type BookingRecord,
  type CreateBookingRequest,
  type HostAvailabilityRule,
  type HostAvailabilityRuleInput,
  type TimeSlot,
} from '@waims/types';
import { SchedulingStoreError } from './events-store';
import { NotificationService } from '../notifications/service';

export const DEFAULT_CONSULTATION_HOST_ID = 'waims-editorial-desk';

function assertValidTimezone(tz: string): string {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    throw new SchedulingStoreError('INVALID_TIMEZONE', 'Invalid IANA timezone', 400);
  }
}

/**
 * Computes UTC epoch ms corresponding to local wall-clock (year, month 1-12, day, hour, minute)
 * in the specified IANA timezone without relying on host machine TZ.
 */
function zonedWallClockToUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string
): number {
  const approxUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(approxUtc));

  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second')
  );
  const offsetMs = asUtc - approxUtc;
  return approxUtc - offsetMs;
}

function formatDisplayLocal(utcMs: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(utcMs));
}

function escapeIcsText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function toIcsTimestamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function buildIcs(booking: {
  id: string;
  type: string;
  startUtc: string;
  endUtc: string;
  notes: string | null;
}): string {
  const summary = `WAIMS ${booking.type.replace(/_/g, ' ')}`;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WAIMS 2.0//Scheduling//EN',
    'BEGIN:VEVENT',
    `UID:${booking.id}@waims.org`,
    `DTSTAMP:${toIcsTimestamp(new Date().toISOString())}`,
    `DTSTART:${toIcsTimestamp(booking.startUtc)}`,
    `DTEND:${toIcsTimestamp(booking.endUtc)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    booking.notes ? `DESCRIPTION:${escapeIcsText(booking.notes)}` : 'DESCRIPTION:WAIMS consultation session',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export const CONSULTATION_HOST_ROUTING: Record<string, string> = {
  publishing_help: 'waims-editorial-desk',
  publishing_consultation: 'waims-editorial-desk',
  editorial_consultation: 'waims-editorial-desk',
  broadcast_prep: 'waims-broadcast-desk',
  raw_to_fine: 'waims-raw-to-fine',
  raw_to_fine_intake: 'waims-raw-to-fine',
  website_development: 'waims-tech-consulting',
  legal_copyright: 'waims-legal-desk',
  accreditation_naac: 'waims-institutional-desk',
  institution_demo: 'waims-institutional-desk',
  general_consultation: 'waims-editorial-desk',
};

export function routeConsultationHost(type: string): string {
  return CONSULTATION_HOST_ROUTING[type] ?? DEFAULT_CONSULTATION_HOST_ID;
}

export class ConsultationBookingStore {
  private readonly rulesByHost = new Map<string, HostAvailabilityRule>();
  private readonly bookingsById = new Map<string, BookingRecord>();
  private readonly inFlightLocks = new Set<string>();

  constructor() {
    this.seedDefaultHostRule();
  }

  private seedDefaultHostRule(): void {
    const hosts = [
      DEFAULT_CONSULTATION_HOST_ID,
      'waims-broadcast-desk',
      'waims-raw-to-fine',
      'waims-tech-consulting',
      'waims-legal-desk',
      'waims-institutional-desk',
    ];
    for (const hostId of hosts) {
      this.rulesByHost.set(
        hostId,
        HostAvailabilityRuleSchema.parse({
          hostId,
          timezone: 'Asia/Kolkata',
          slotDurationMinutes: 30,
          bufferMinutes: 10,
          windows: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
            dayOfWeek,
            startTime: '10:00',
            endTime: '18:00',
          })),
          blackoutDates: [],
        })
      );
    }
  }

  /**
   * P6-T01-S3: First consultation call is 100% free per customer (by ID or email) per type.
   * Subsequent bookings of the same type are priced at ₹1,499 (149900 paise) + GST.
   */
  public checkFirstCallFree(guestIdOrEmail: string, type: string): { isFree: boolean; feePaise: number } {
    const key = guestIdOrEmail.toLowerCase().trim();
    const existing = Array.from(this.bookingsById.values()).filter(
      (b) =>
        b.type === type &&
        b.status !== 'cancelled' &&
        (b.guestId.toLowerCase() === key || b.guestEmail.toLowerCase() === key)
    );
    if (existing.length === 0) {
      return { isFree: true, feePaise: 0 };
    }
    return { isFree: false, feePaise: 149900 };
  }

  public setHostAvailability(input: HostAvailabilityRuleInput): HostAvailabilityRule {
    const parsed = HostAvailabilityRuleSchema.parse(input);
    assertValidTimezone(parsed.timezone);
    this.rulesByHost.set(parsed.hostId, parsed);
    return parsed;
  }

  public getHostAvailability(hostId: string): HostAvailabilityRule | null {
    return this.rulesByHost.get(hostId) ?? null;
  }

  private hasOverlap(hostId: string, startMs: number, endMs: number): boolean {
    for (const b of this.bookingsById.values()) {
      if (b.hostId !== hostId) continue;
      if (b.status === 'cancelled') continue;
      const bStart = Date.parse(b.startUtc);
      const bEnd = Date.parse(b.endUtc);
      if (startMs < bEnd && endMs > bStart) {
        return true;
      }
    }
    return false;
  }

  public getAvailableSlots(query: AvailableSlotsQuery): TimeSlot[] {
    const parsed = AvailableSlotsQuerySchema.parse(query);
    const rule = this.rulesByHost.get(parsed.hostId);
    if (!rule) return [];

    const displayTz = assertValidTimezone(parsed.timezone ?? rule.timezone ?? 'Asia/Kolkata');
    const [fy, fm, fd] = parsed.fromDate.split('-').map(Number);
    const [ty, tm, td] = parsed.toDate.split('-').map(Number);
    const startDay = Date.UTC(fy, fm - 1, fd);
    const endDay = Date.UTC(ty, tm - 1, td);
    if (endDay < startDay) {
      throw new SchedulingStoreError('INVALID_RANGE', 'toDate must be on or after fromDate', 400);
    }

    const maxDays = 31;
    const slots: TimeSlot[] = [];
    const stepMs = (rule.slotDurationMinutes + rule.bufferMinutes) * 60_000;
    const durationMs = rule.slotDurationMinutes * 60_000;

    for (let d = 0; d < maxDays; d++) {
      const cur = new Date(startDay + d * 86_400_000);
      if (cur.getTime() > endDay) break;

      const y = cur.getUTCFullYear();
      const m = cur.getUTCMonth() + 1;
      const day = cur.getUTCDate();
      const isoDate = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (rule.blackoutDates.includes(isoDate)) continue;

      const dow = cur.getUTCDay();
      const windows = rule.windows.filter((w) => w.dayOfWeek === dow);
      for (const win of windows) {
        const [sh, sm] = win.startTime.split(':').map(Number);
        const [eh, em] = win.endTime.split(':').map(Number);
        const winStartMs = zonedWallClockToUtcMs(y, m, day, sh, sm, rule.timezone);
        const winEndMs = zonedWallClockToUtcMs(y, m, day, eh, em, rule.timezone);

        for (let cursor = winStartMs; cursor + durationMs <= winEndMs; cursor += stepMs) {
          const slotEnd = cursor + durationMs;
          if (this.hasOverlap(rule.hostId, cursor, slotEnd)) continue;
          slots.push({
            startUtc: new Date(cursor).toISOString(),
            endUtc: new Date(slotEnd).toISOString(),
            hostTimezone: rule.timezone,
            displayLocal: formatDisplayLocal(cursor, displayTz),
          });
        }
      }
    }

    return slots;
  }

  public createBooking(
    input: CreateBookingRequest,
    guest: { id: string; email: string; name: string }
  ): BookingRecord {
    const parsed = CreateBookingRequestSchema.parse(input);
    const guestTz = assertValidTimezone(parsed.guestTimezone || 'Asia/Kolkata');
    const startMs = Date.parse(parsed.startUtc);
    const endMs = Date.parse(parsed.endUtc);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      throw new SchedulingStoreError('INVALID_SLOT', 'End time must be after start time', 400);
    }

    const rule = this.rulesByHost.get(parsed.hostId);
    const hostTimezone = rule?.timezone ?? 'Asia/Kolkata';

    // Atomic synchronous lock preventing concurrent double-booking
    const lockKey = `${parsed.hostId}:${startMs}:${endMs}`;
    if (this.inFlightLocks.has(lockKey) || this.hasOverlap(parsed.hostId, startMs, endMs)) {
      throw new SchedulingStoreError('SLOT_UNAVAILABLE', 'Selected time slot is already booked', 409);
    }

    this.inFlightLocks.add(lockKey);
    try {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const startIso = new Date(startMs).toISOString();
      const endIso = new Date(endMs).toISOString();
      const notes = parsed.notes ?? null;

      const record: BookingRecord = {
        id,
        hostId: parsed.hostId,
        guestId: guest.id,
        guestEmail: guest.email,
        guestName: guest.name,
        type: parsed.type,
        status: 'confirmed',
        startUtc: startIso,
        endUtc: endIso,
        hostTimezone,
        guestTimezone: guestTz,
        notes,
        meetingLink: null,
        meetingProvider: 'unassigned',
        calendarEventId: null,
        icsContent: buildIcs({ id, type: parsed.type, startUtc: startIso, endUtc: endIso, notes }),
        reminders: [
          {
            id: crypto.randomUUID(),
            bookingId: id,
            offsetHours: 24,
            scheduledForUtc: new Date(startMs - 24 * 3_600_000).toISOString(),
            status: 'scheduled',
            sentAtUtc: null,
          },
          {
            id: crypto.randomUUID(),
            bookingId: id,
            offsetHours: 1,
            scheduledForUtc: new Date(startMs - 3_600_000).toISOString(),
            status: 'scheduled',
            sentAtUtc: null,
          },
        ],
        cancelReason: null,
        createdAt: now,
        updatedAt: now,
      };
      this.bookingsById.set(id, record);

      // Dispatch booking confirmation notification/email
      void NotificationService.notify({
        userId: guest.id,
        userEmail: guest.email,
        userName: guest.name,
        event: 'scheduling.booking_confirmed',
        category: 'scheduling',
        title: `WAIMS Booking Confirmed: ${parsed.type.replace(/_/g, ' ')}`,
        message: `Your booking for ${parsed.type.replace(/_/g, ' ')} on ${startIso} has been confirmed. Calendar invitation (.ics) is attached.`,
        channels: ['email', 'in_app'],
      });

      return record;
    } finally {
      this.inFlightLocks.delete(lockKey);
    }
  }

  public listForUser(userId: string, isStaff: boolean): BookingRecord[] {
    return Array.from(this.bookingsById.values())
      .filter((b) => isStaff || b.guestId === userId || b.hostId === userId)
      .sort((a, b) => Date.parse(a.startUtc) - Date.parse(b.startUtc));
  }

  public getBookingForUser(
    id: string,
    actor: { id: string; role: string }
  ): BookingRecord | null {
    const existing = this.bookingsById.get(id);
    const isStaff = actor.role === 'admin' || actor.role === 'super_admin';
    if (!existing || (!isStaff && existing.guestId !== actor.id && existing.hostId !== actor.id)) {
      return null;
    }
    return existing;
  }

  public cancelBooking(
    id: string,
    actor: { id: string; role: string },
    reason?: string
  ): BookingRecord | null {
    const existing = this.bookingsById.get(id);
    const isStaff = actor.role === 'admin' || actor.role === 'super_admin';
    if (!existing || (!isStaff && existing.guestId !== actor.id && existing.hostId !== actor.id)) {
      return null;
    }
    if (existing.status === 'cancelled') {
      return existing;
    }

    const cancelled: BookingRecord = {
      ...existing,
      status: 'cancelled',
      cancelReason: reason?.trim() || null,
      reminders: existing.reminders.map((r) => ({ ...r, status: 'cancelled' })),
      updatedAt: new Date().toISOString(),
    };
    this.bookingsById.set(id, cancelled);

    // Dispatch cancellation notice email
    void NotificationService.notify({
      userId: cancelled.guestId,
      userEmail: cancelled.guestEmail,
      userName: cancelled.guestName,
      event: 'scheduling.booking_cancelled',
      category: 'scheduling',
      title: `WAIMS Booking Cancelled: ${cancelled.type.replace(/_/g, ' ')}`,
      message: `Your booking for ${cancelled.type.replace(/_/g, ' ')} scheduled for ${cancelled.startUtc} has been cancelled.${cancelled.cancelReason ? ` Reason: ${cancelled.cancelReason}` : ''}`,
      channels: ['email', 'in_app'],
    });

    return cancelled;
  }

  /**
   * Scans confirmed bookings and dispatches due reminder notifications (e.g. 24h, 1h).
   */
  public async dispatchDueReminders(options?: {
    nowMs?: number;
  }): Promise<Array<{ reminderId: string; bookingId: string; userEmail: string; offsetHours: number }>> {
    const nowMs = options?.nowMs ?? Date.now();
    const dispatched: Array<{ reminderId: string; bookingId: string; userEmail: string; offsetHours: number }> = [];

    for (const booking of this.bookingsById.values()) {
      if (booking.status !== 'confirmed') continue;

      for (const reminder of booking.reminders) {
        if (reminder.status === 'scheduled' && Date.parse(reminder.scheduledForUtc) <= nowMs) {
          reminder.status = 'sent';
          reminder.sentAtUtc = new Date(nowMs).toISOString();

          await NotificationService.notify({
            userId: booking.guestId,
            userEmail: booking.guestEmail,
            userName: booking.guestName,
            event: 'scheduling.booking_reminder',
            category: 'scheduling',
            title: `WAIMS Booking Reminder: In ${reminder.offsetHours} hour(s)`,
            message: `Reminder for your scheduled ${booking.type.replace(/_/g, ' ')} session starting at ${booking.startUtc}. Calendar invitation (.ics) is attached.`,
            channels: ['email', 'in_app'],
          });

          dispatched.push({
            reminderId: reminder.id,
            bookingId: booking.id,
            userEmail: booking.guestEmail,
            offsetHours: reminder.offsetHours,
          });
        }
      }
    }

    return dispatched;
  }

  public clear(): void {
    this.bookingsById.clear();
    this.rulesByHost.clear();
    this.inFlightLocks.clear();
    this.seedDefaultHostRule();
  }
}

const g_bookings = globalThis as unknown as {
  __waimsConsultationBookingStore?: ConsultationBookingStore;
};
export const defaultConsultationBookingStore: ConsultationBookingStore =
  (g_bookings.__waimsConsultationBookingStore ??= new ConsultationBookingStore());
