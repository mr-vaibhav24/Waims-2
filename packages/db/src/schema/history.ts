import { index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from './users';

export const documentStates = pgTable(
  'document_states',
  {
    documentId: text('document_id').primaryKey(),
    ownerId: uuid('owner_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    entityType: text('entity_type').notNull().default('chapter'),
    title: text('title').notNull().default('Untitled Chapter'),
    contentJson: text('content_json').notNull(),
    contentText: text('content_text').notNull().default(''),
    wordCount: integer('word_count').notNull().default(0),
    characterCount: integer('character_count').notNull().default(0),
    version: integer('version').notNull().default(1),
    yjsStateBase64: text('yjs_state_base64'),
    lastEditedById: text('last_edited_by_id').notNull(),
    lastEditedByName: text('last_edited_by_name').notNull(),
    lastEditedByRole: text('last_edited_by_role').notNull(),
    lastEditedAt: timestamp('last_edited_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull()
  },
  (table) => [index('document_states_owner_idx').on(table.ownerId)]
);

export const documentSnapshots = pgTable(
  'document_snapshots',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    documentId: text('document_id')
      .references(() => documentStates.documentId, { onDelete: 'cascade' })
      .notNull(),
    entityType: text('entity_type').notNull().default('chapter'),
    version: integer('version').notNull(),
    trigger: text('trigger').notNull().default('manual'),
    title: text('title').notNull(),
    contentJson: text('content_json').notNull(),
    contentText: text('content_text').notNull().default(''),
    wordCount: integer('word_count').notNull().default(0),
    characterCount: integer('character_count').notNull().default(0),
    authorId: text('author_id').notNull(),
    authorName: text('author_name').notNull(),
    authorRole: text('author_role').notNull(),
    metadataJson: text('metadata_json'),
    createdAt: timestamp('created_at').defaultNow().notNull()
  },
  (table) => [
    index('document_snapshots_doc_ver_idx').on(table.documentId, table.version),
    index('document_snapshots_doc_created_idx').on(table.documentId, table.createdAt)
  ]
);
