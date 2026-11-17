import { pgTable, text, timestamp, uuid, integer } from 'drizzle-orm/pg-core';

export const documentEmbeddings = pgTable('document_embeddings', {
  id: uuid('id').primaryKey().defaultRandom(),
  entityType: text('entity_type').notNull(), // chapter, paper, book
  entityId: uuid('entity_id').notNull(),
  chunkIndex: integer('chunk_index').notNull(),
  contentChunk: text('content_chunk').notNull(),
  embeddingVector: text('embedding_vector').notNull(), // Serialized vector representation compatible with pgvector
  createdAt: timestamp('created_at').defaultNow().notNull()
});
