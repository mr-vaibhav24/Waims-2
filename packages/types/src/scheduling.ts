import { z } from 'zod';

export const BookingTypeSchema = z.enum([
  'broadcast_prep',
  'editorial_consultation',
  'publishing_consultation',
  'institution_demo',
  'raw_to_fine_intake',
  'publishing_help',
  'raw_to_fine',
  'website_development',
  'legal_copyright',
  'accreditation_naac',
  'general_consultation'
]);
export type BookingType = z.infer<typeof BookingTypeSchema>;

export const BookingStatusSchema = z.enum(['confirmed', 'rescheduled', 'cancelled', 'completed']);
export type BookingStatus = z.infer<typeof BookingStatusSchema>;

export const WeeklyAvailabilityWindowSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6), // 0 = Sunday .. 6 = Saturday
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:MM 24h format'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:MM 24h format')
});
export type WeeklyAvailabilityWindow = z.infer<typeof WeeklyAvailabilityWindowSchema>;

export const HostAvailabilityRuleSchema = z.object({
  hostId: z.string().min(1),
  timezone: z.string().min(1).default('Asia/Kolkata'),
  slotDurationMinutes: z.number().int().min(15).max(180).default(30),
  bufferMinutes: z.number().int().min(0).max(60).default(10),
  windows: z.array(WeeklyAvailabilityWindowSchema).min(1),
  blackoutDates: z
    .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD'))
    .default([])
});
export type HostAvailabilityRule = z.infer<typeof HostAvailabilityRuleSchema>;
export type HostAvailabilityRuleInput = z.input<typeof HostAvailabilityRuleSchema>;

export const AvailableSlotsQuerySchema = z.object({
  hostId: z.string().min(1),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'fromDate must be YYYY-MM-DD'),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'toDate must be YYYY-MM-DD'),
  timezone: z.string().min(1).optional()
});
export type AvailableSlotsQuery = z.infer<typeof AvailableSlotsQuerySchema>;

export interface TimeSlot {
  startUtc: string;
  endUtc: string;
  hostTimezone: string;
  displayLocal: string;
}

export const CreateBookingRequestSchema = z.object({
  hostId: z.string().min(1),
  type: BookingTypeSchema,
  startUtc: z.string().datetime({ offset: true }),
  endUtc: z.string().datetime({ offset: true }),
  guestTimezone: z.string().min(1).default('Asia/Kolkata'),
  notes: z.string().trim().max(1000).optional(),
  requirements: z.string().trim().max(2000).optional(),
  attachmentUrls: z.array(z.string()).default([]),
  requireMeetLink: z.boolean().default(false)
});
export type CreateBookingRequest = z.input<typeof CreateBookingRequestSchema>;

export const RescheduleBookingRequestSchema = z.object({
  startUtc: z.string().datetime({ offset: true }),
  endUtc: z.string().datetime({ offset: true }),
  reason: z.string().trim().max(500).optional()
});
export type RescheduleBookingRequest = z.infer<typeof RescheduleBookingRequestSchema>;

export interface BookingReminder {
  id: string;
  bookingId: string;
  offsetHours: 24 | 1;
  scheduledForUtc: string;
  status: 'scheduled' | 'sent' | 'cancelled';
  sentAtUtc: string | null;
}

export interface BookingRecord {
  id: string;
  hostId: string;
  guestId: string;
  guestEmail: string;
  guestName: string;
  type: BookingType;
  status: BookingStatus;
  startUtc: string;
  endUtc: string;
  hostTimezone: string;
  guestTimezone: string;
  notes: string | null;
  meetingLink: string | null;
  meetingProvider: 'google_meet' | 'unassigned';
  calendarEventId: string | null;
  icsContent: string;
  reminders: BookingReminder[];
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
}
