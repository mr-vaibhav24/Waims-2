import { pgTable, text, timestamp, uuid, boolean } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('reader'),
  emailVerified: boolean('email_verified').default(false).notNull(),
  totpSecret: text('totp_secret'),
  twoFactorEnabled: boolean('two_factor_enabled').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

export const profiles = pgTable('profiles', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull().unique(),
  title: text('title'),
  phdStream: text('phd_stream'),
  designation: text('designation'),
  institution: text('institution'),
  academicSummary: text('academic_summary'),
  photoUrl: text('photo_url'),
  orcidId: text('orcid_id'),
  googleScholarId: text('google_scholar_id'),
  websiteUrl: text('website_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

export const institutions = pgTable('institutions', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  address: text('address'),
  verified: boolean('verified').default(false).notNull(),
  adminId: uuid('admin_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull()
});

export const institutionMembers = pgTable('institution_members', {
  id: uuid('id').primaryKey().defaultRandom(),
  institutionId: uuid('institution_id').references(() => institutions.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  department: text('department'),
  joinedAt: timestamp('joined_at').defaultNow().notNull()
});
