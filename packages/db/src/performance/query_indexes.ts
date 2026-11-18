/**
 * Recommended PostgreSQL Indexes for WAIMS 2.0 High-Concurrency Traffic.
 * Designed to support < 50ms query times under 200 concurrent VUs.
 */

export interface IndexRecommendation {
  table: string;
  indexName: string;
  columns: string[];
  type: 'btree' | 'gin' | 'gist';
  purpose: string;
}

export const RECOMMENDED_QUERY_INDEXES: IndexRecommendation[] = [
  // 1. Publications & Catalog
  {
    table: 'books',
    indexName: 'idx_books_slug',
    columns: ['slug'],
    type: 'btree',
    purpose: 'O(1) PDP book retrieval by URL slug',
  },
  {
    table: 'books',
    indexName: 'idx_books_status_published_at',
    columns: ['status', 'published_at DESC'],
    type: 'btree',
    purpose: 'Catalog feed sorting and public listing pagination',
  },
  {
    table: 'books',
    indexName: 'idx_books_author_id',
    columns: ['author_id'],
    type: 'btree',
    purpose: 'Author dashboard and profile listings',
  },
  {
    table: 'books',
    indexName: 'idx_books_title_trgm',
    columns: ['title gin_trgm_ops'],
    type: 'gin',
    purpose: 'Fast trigram fuzzy search across English and Hindi titles',
  },

  // 2. Chapters & Reader
  {
    table: 'chapters',
    indexName: 'idx_chapters_book_id_order',
    columns: ['book_id', 'order_index ASC'],
    type: 'btree',
    purpose: 'Reader pagination and chapter traversal',
  },

  // 3. User Authentication & Sessions
  {
    table: 'users',
    indexName: 'idx_users_email',
    columns: ['email'],
    type: 'btree',
    purpose: 'Instant credential lookup during login & auth checks',
  },
  {
    table: 'sessions',
    indexName: 'idx_sessions_user_id_expires_at',
    columns: ['user_id', 'expires_at DESC'],
    type: 'btree',
    purpose: 'Session validation and active token authentication',
  },

  // 4. Analytics & Counters
  {
    table: 'analytics_counters',
    indexName: 'idx_analytics_counters_book_date',
    columns: ['book_id', 'date DESC'],
    type: 'btree',
    purpose: 'Fast PDP views counter aggregation without table scans',
  },

  // 5. Commerce & Orders
  {
    table: 'orders',
    indexName: 'idx_orders_user_id_status',
    columns: ['user_id', 'status'],
    type: 'btree',
    purpose: 'User purchase history and membership verification',
  },
];

export function generateSqlIndexScript(): string {
  const lines: string[] = [
    '-- WAIMS 2.0 High-Traffic Query Indexing Migration',
    'CREATE EXTENSION IF NOT EXISTS pg_trgm;',
    '',
  ];

  for (const idx of RECOMMENDED_QUERY_INDEXES) {
    const usingClause = idx.type !== 'btree' ? ` USING ${idx.type}` : '';
    lines.push(
      `-- ${idx.purpose}`,
      `CREATE INDEX IF NOT EXISTS ${idx.indexName} ON ${idx.table}${usingClause} (${idx.columns.join(', ')});`,
      ''
    );
  }

  return lines.join('\n');
}

