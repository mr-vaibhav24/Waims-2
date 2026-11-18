-- WAIMS 2.0 PostgreSQL Production Performance Indexes
-- Subtask P8-T02-S2: Database query tuning and index optimization for <50ms query times

-- Enable trigram indexing extension for fast full-text fuzzy search (English + Hindi)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Publications & Catalog
CREATE INDEX IF NOT EXISTS idx_books_slug ON books (slug);
CREATE INDEX IF NOT EXISTS idx_books_status_published_at ON books (status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_books_author_id ON books (author_id);
CREATE INDEX IF NOT EXISTS idx_books_title_trgm ON books USING gin (title gin_trgm_ops);

-- 2. Chapters & Reader Pagination
CREATE INDEX IF NOT EXISTS idx_chapters_book_id_order ON chapters (book_id, order_index ASC);
CREATE INDEX IF NOT EXISTS idx_chapters_status ON chapters (status);

-- 3. Users, Authentication & Sessions
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id_expires_at ON sessions (user_id, expires_at DESC);

-- 4. Analytics & Counters
CREATE INDEX IF NOT EXISTS idx_analytics_counters_book_date ON analytics_counters (book_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_book_timestamp ON analytics_events (book_id, timestamp DESC);

-- 5. Commerce, Subscriptions & Orders
CREATE INDEX IF NOT EXISTS idx_orders_user_id_status ON orders (user_id, status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_status ON subscriptions (user_id, status);

-- 6. Recommendations & Vector Embeddings
CREATE INDEX IF NOT EXISTS idx_book_interactions_user_book ON book_interactions (user_id, book_id);

