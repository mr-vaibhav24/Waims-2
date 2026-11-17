import { pgTable, text, timestamp, uuid, integer, boolean, index } from 'drizzle-orm/pg-core';
import { books, chapters } from './publications';

export const bookCounters = pgTable('book_counters', {
  bookId: uuid('book_id').primaryKey().references(() => books.id, { onDelete: 'cascade' }),
  views: integer('views').default(0).notNull(),
  readsStarted: integer('reads_started').default(0).notNull(),
  readsCompleted: integer('reads_completed').default(0).notNull(),
  listenMinutes: integer('listen_minutes').default(0).notNull(),
  downloads: integer('downloads').default(0).notNull(),
  shares: integer('shares').default(0).notNull(),
  lastUpdated: timestamp('last_updated').defaultNow().notNull()
});

export const analyticsEvents = pgTable('analytics_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  eventType: text('event_type').notNull(),
  bookId: uuid('book_id').references(() => books.id, { onDelete: 'cascade' }).notNull(),
  chapterId: uuid('chapter_id').references(() => chapters.id, { onDelete: 'set null' }),
  durationSeconds: integer('duration_seconds'),
  pagesRead: integer('pages_read'),
  listenMinutes: integer('listen_minutes'),
  isBot: boolean('is_bot').default(false).notNull(),
  hasConsent: boolean('has_consent').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull()
}, (table) => [
  index('analytics_events_book_idx').on(table.bookId),
  index('analytics_events_type_idx').on(table.eventType),
  index('analytics_events_created_idx').on(table.createdAt)
]);
