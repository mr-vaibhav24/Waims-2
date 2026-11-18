import { pgTable, text, timestamp, uuid, integer, boolean, index } from 'drizzle-orm/pg-core';
import { tsvector } from './publications';

export const documentEmbeddings = pgTable('document_embeddings', {
  id: uuid('id').primaryKey().defaultRandom(),
  entityType: text('entity_type').notNull().default('chapter'), // chapter, paper, book, article
  entityId: uuid('entity_id').notNull(),
  bookId: uuid('book_id'),
  chapterId: uuid('chapter_id'),
  authorId: uuid('author_id'),
  language: text('language').notNull().default('en'),
  chunkIndex: integer('chunk_index').notNull(),
  pageNumber: integer('page_number'),
  sectionTitle: text('section_title'),
  contentChunk: text('content_chunk').notNull(),
  contextHeader: text('context_header'),
  fullText: text('full_text'),
  embeddingVector: text('embedding_vector').notNull(), // Serialized vector representation compatible with pgvector (BGE-M3)
  sparseWeights: text('sparse_weights'), // Lexical weights for BGE-M3 / BM25 hybrid search
  accessLevel: text('access_level').notNull().default('free'), // free, paid
  aiOptIn: boolean('ai_opt_in').notNull().default(true),
  tsvEnglish: tsvector('tsv_english'),
  tsvHindi: tsvector('tsv_hindi'),
  createdAt: timestamp('created_at').defaultNow().notNull()
}, (table) => [
  index('embeddings_book_idx').on(table.bookId),
  index('embeddings_chapter_idx').on(table.chapterId),
  index('embeddings_entity_idx').on(table.entityType, table.entityId),
  index('embeddings_opt_in_idx').on(table.aiOptIn),
  index('embeddings_access_idx').on(table.accessLevel),
  index('embeddings_tsv_en_idx').using('gin', table.tsvEnglish),
  index('embeddings_tsv_hi_idx').using('gin', table.tsvHindi),
]);
