import { pgTable, text, timestamp, uuid, integer, doublePrecision } from 'drizzle-orm/pg-core';
import { submissions } from './workflow';
import { users } from './users';

export const qrateAssessments = pgTable('qrate_assessments', {
  id: uuid('id').primaryKey().defaultRandom(),
  submissionId: uuid('submission_id').references(() => submissions.id, { onDelete: 'cascade' }).notNull(),
  assessorId: uuid('assessor_id').references(() => users.id),
  overallScore: doublePrecision('overall_score').notNull(),
  gradeBand: text('grade_band').notNull(), // A+++, A++, A+, A, B++, B+, B
  status: text('status').notNull().default('draft'), // draft, confirmed, published
  createdAt: timestamp('created_at').defaultNow().notNull(),
  confirmedAt: timestamp('confirmed_at')
});

export const qrateScores = pgTable('qrate_scores', {
  id: uuid('id').primaryKey().defaultRandom(),
  assessmentId: uuid('assessment_id').references(() => qrateAssessments.id, { onDelete: 'cascade' }).notNull(),
  dimension: text('dimension').notNull(), // research_depth, innovation, social_benefit, sdg_alignment, green_env, energy, academic_rigor, contributor_credibility
  score: integer('score').notNull(), // 0 to 10
  weight: doublePrecision('weight').default(1.0).notNull(),
  evidenceQuote: text('evidence_quote'),
  rationale: text('rationale')
});

export const qrateCards = pgTable('qrate_cards', {
  id: uuid('id').primaryKey().defaultRandom(),
  publicationId: uuid('publication_id').notNull(),
  overallGrade: text('overall_grade').notNull(),
  overallScore: doublePrecision('overall_score').notNull(),
  radarScoresJson: text('radar_scores_json').notNull(),
  badgeUrl: text('badge_url'),
  generatedAt: timestamp('generated_at').defaultNow().notNull()
});
