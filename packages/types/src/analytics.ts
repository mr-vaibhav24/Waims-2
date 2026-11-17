import { z } from 'zod';

export const AnalyticsEventTypeSchema = z.enum([
  'read_started',
  'page_turned',
  'read_completed',
  'listen_started',
  'listen_minutes',
  'download',
  'share',
  'page_view'
]);
export type AnalyticsEventType = z.infer<typeof AnalyticsEventTypeSchema>;

export const AnalyticsEventSchema = z.object({
  eventType: AnalyticsEventTypeSchema,
  bookId: z.string().uuid(),
  chapterId: z.string().uuid().optional(),
  durationSeconds: z.number().int().nonnegative().optional(),
  pagesRead: z.number().int().nonnegative().optional(),
  listenMinutes: z.number().nonnegative().optional(),
  clientTimestamp: z.string().datetime().optional(),
  sessionId: z.string().optional(),
  hasConsent: z.boolean().default(true)
});
export type AnalyticsEvent = z.infer<typeof AnalyticsEventSchema>;

export const AnalyticsEventBatchSchema = z.object({
  events: z.array(AnalyticsEventSchema).min(1).max(50)
});
export type AnalyticsEventBatch = z.infer<typeof AnalyticsEventBatchSchema>;

export const BookCountersSchema = z.object({
  bookId: z.string().uuid(),
  views: z.number().int().nonnegative(),
  readsStarted: z.number().int().nonnegative(),
  readsCompleted: z.number().int().nonnegative(),
  listenMinutes: z.number().nonnegative(),
  downloads: z.number().int().nonnegative(),
  shares: z.number().int().nonnegative(),
  lastUpdated: z.string()
});
export type BookCounters = z.infer<typeof BookCountersSchema>;
