import { pgTable, text, timestamp, uuid, integer, boolean, index, customType } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users, institutions } from './users';

export const tsvector = customType<{ data: string }>({
  dataType() {
    return 'tsvector';
  },
});

export const books = pgTable('books', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  subtitle: text('subtitle'),
  hindiTitle: text('hindi_title'),
  hindiDescription: text('hindi_description'),
  description: text('description'),
  keywords: text('keywords'),
  slug: text('slug').notNull().unique(),
  bookType: text('book_type').notNull().default('common'), // common, individual, institutional
  theme: text('theme'),
  capacityPages: integer('capacity_pages').notNull().default(200),
  currentPages: integer('current_pages').notNull().default(0),
  status: text('status').notNull().default('draft'), // draft, pre_launch, accepting_chapters, review, published, archived
  isbn: text('isbn'),
  doi: text('doi'),
  language: text('language').notNull().default('en'),
  aiOptIn: boolean('ai_opt_in').notNull().default(true),
  coverUrl: text('cover_url'),
  authorId: uuid('author_id').references(() => users.id).notNull(),
  institutionId: uuid('institution_id').references(() => institutions.id),
  tsvEnglish: tsvector('tsv_english'),
  tsvHindi: tsvector('tsv_hindi'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
}, (table) => [
  index('books_tsv_en_idx').using('gin', table.tsvEnglish),
  index('books_tsv_hi_idx').using('gin', table.tsvHindi),
  index('books_title_trgm_idx').using('gin', sql`${table.title} gin_trgm_ops`),
  index('books_hindi_title_trgm_idx').using('gin', sql`${table.hindiTitle} gin_trgm_ops`),
  index('books_status_idx').on(table.status),
  index('books_theme_idx').on(table.theme),
]);

export const chapters = pgTable('chapters', {
  id: uuid('id').primaryKey().defaultRandom(),
  bookId: uuid('book_id').references(() => books.id, { onDelete: 'cascade' }).notNull(),
  authorId: uuid('author_id').references(() => users.id).notNull(),
  title: text('title').notNull(),
  abstract: text('abstract'),
  wordCount: integer('word_count').default(0).notNull(),
  pageCount: integer('page_count').default(0).notNull(),
  chapterNumber: integer('chapter_number'),
  status: text('status').notNull().default('draft'), // draft, submitted, under_review, accepted, published
  contentJson: text('content_json'),
  contentHtml: text('content_html'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

export const articles = pgTable('articles', {
  id: uuid('id').primaryKey().defaultRandom(),
  authorId: uuid('author_id').references(() => users.id).notNull(),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  summary: text('summary'),
  status: text('status').notNull().default('draft'),
  contentHtml: text('content_html'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

export const whitePapers = pgTable('white_papers', {
  id: uuid('id').primaryKey().defaultRandom(),
  authorId: uuid('author_id').references(() => users.id).notNull(),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  status: text('status').notNull().default('draft'),
  contentHtml: text('content_html'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});
