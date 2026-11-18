import { pgTable, text, integer, timestamp, jsonb, doublePrecision } from 'drizzle-orm/pg-core';

export const editorProfiles = pgTable('editor_profiles', {
  userId: text('user_id').primaryKey(),
  displayName: text('display_name').notNull(),
  email: text('email').notNull(),
  tier: text('tier').notNull().default('junior'), // 'junior' | 'senior'
  languages: jsonb('languages').$type<string[]>().notNull().default(['en']),
  streams: jsonb('streams').$type<string[]>().notNull().default([]),
  weeklyCapacityPoints: integer('weekly_capacity_points').notNull().default(20),
  currentLoadPoints: integer('current_load_points').notNull().default(0),
  status: text('status').notNull().default('available'), // 'available' | 'busy' | 'on_leave'
  leaveUntil: timestamp('leave_until', { withTimezone: true }),
  institutionId: text('institution_id'),
  avgTurnaroundHours: doublePrecision('avg_turnaround_hours').notNull().default(0),
  approvalsCount: integer('approvals_count').notNull().default(0),
  changesRequestedCount: integer('changes_requested_count').notNull().default(0),
  lastAssignedAt: timestamp('last_assigned_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const editorDedicatedClients = pgTable('editor_dedicated_clients', {
  clientId: text('client_id').primaryKey(),
  clientName: text('client_name').notNull(),
  clientType: text('client_type').notNull().default('institution'), // 'institution' | 'enterprise'
  primaryEditorId: text('primary_editor_id')
    .notNull()
    .references(() => editorProfiles.userId, { onDelete: 'restrict' }),
  backupEditorId: text('backup_editor_id').references(() => editorProfiles.userId, {
    onDelete: 'set null',
  }),
  updatedBy: text('updated_by').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
