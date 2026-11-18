import { pgTable, uuid, text, boolean, timestamp } from 'drizzle-orm/pg-core';

export const contactMessages = pgTable('contact_messages', {
  id: uuid('id').defaultRandom().primaryKey(),
  topic: text('topic').notNull().default('general'),
  name: text('name').notNull(),
  email: text('email').notNull(),
  organisation: text('organisation'),
  message: text('message').notNull(),
  read: boolean('read').notNull().default(false),
  readAt: timestamp('read_at', { withTimezone: true }),
  readBy: text('read_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
