import { pgTable, text, timestamp, uuid, boolean } from 'drizzle-orm/pg-core';
import { users } from './users';

export const submissions = pgTable('submissions', {
  id: uuid('id').primaryKey().defaultRandom(),
  publicationId: uuid('publication_id').notNull(),
  publicationType: text('publication_type').notNull().default('chapter'), // chapter, article, white_paper
  authorId: uuid('author_id').references(() => users.id).notNull(),
  status: text('status').notNull().default('pending'), // pending, in_review, revisions_requested, accepted, rejected
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

export const reviewAssignments = pgTable('review_assignments', {
  id: uuid('id').primaryKey().defaultRandom(),
  submissionId: uuid('submission_id').references(() => submissions.id, { onDelete: 'cascade' }).notNull(),
  reviewerId: uuid('reviewer_id').references(() => users.id).notNull(),
  status: text('status').notNull().default('assigned'), // assigned, in_progress, completed, declined
  assignedAt: timestamp('assigned_at').defaultNow().notNull(),
  dueAt: timestamp('due_at').notNull(),
  completedAt: timestamp('completed_at')
});

export const reviewComments = pgTable('review_comments', {
  id: uuid('id').primaryKey().defaultRandom(),
  reviewAssignmentId: uuid('review_assignment_id').references(() => reviewAssignments.id, { onDelete: 'cascade' }).notNull(),
  authorVisible: boolean('author_visible').default(true).notNull(),
  commentText: text('comment_text').notNull(),
  recommendation: text('recommendation').notNull(), // accept, minor_revision, major_revision, reject
  submittedAt: timestamp('submitted_at').defaultNow().notNull()
});

export const editorialDecisions = pgTable('editorial_decisions', {
  id: uuid('id').primaryKey().defaultRandom(),
  submissionId: uuid('submission_id').references(() => submissions.id, { onDelete: 'cascade' }).notNull(),
  editorId: uuid('editor_id').references(() => users.id).notNull(),
  decision: text('decision').notNull(), // accepted, rejected, revisions_required
  rationale: text('rationale'),
  decidedAt: timestamp('decided_at').defaultNow().notNull()
});
