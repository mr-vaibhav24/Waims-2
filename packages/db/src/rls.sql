-- WAIMS 2.0 PostgreSQL Row-Level Security (RLS) Policies
-- Enforces database-level defense-in-depth against IDOR / Broken Access Control (OWASP A01)

-- 1. Enable RLS on sensitive tables
ALTER TABLE books ENABLE ROW LEVEL SECURITY;
ALTER TABLE chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- 2. Books Table Policies
-- Any authenticated or anonymous user can read published books
CREATE POLICY books_public_published_read
  ON books
  FOR SELECT
  USING (status = 'published');

-- Authors can view their own drafts and in-progress books; Admins & Super Admins can view all
CREATE POLICY books_author_or_admin_read
  ON books
  FOR SELECT
  USING (
    author_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    OR current_setting('app.current_user_role', true) IN ('admin', 'super_admin')
  );

-- Authors can insert their own books
CREATE POLICY books_author_insert
  ON books
  FOR INSERT
  WITH CHECK (
    author_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
  );

-- Authors can update their own non-published books; Admins can update any
CREATE POLICY books_author_or_admin_update
  ON books
  FOR UPDATE
  USING (
    (author_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid AND status != 'published')
    OR current_setting('app.current_user_role', true) IN ('admin', 'super_admin')
  );

-- 3. Chapters Table Policies
CREATE POLICY chapters_author_or_reviewer_read
  ON chapters
  FOR SELECT
  USING (
    author_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    OR book_id IN (SELECT id FROM books WHERE status = 'published')
    OR current_setting('app.current_user_role', true) IN ('proofreader', 'qrate_assessor', 'admin', 'super_admin')
  );

-- 4. Audit Logs Table Policies (Append-only & Admin-only read)
CREATE POLICY audit_logs_admin_select
  ON audit_logs
  FOR SELECT
  USING (
    current_setting('app.current_user_role', true) IN ('admin', 'super_admin')
  );

CREATE POLICY audit_logs_append_only
  ON audit_logs
  FOR INSERT
  WITH CHECK (true);

-- Disallow UPDATE and DELETE on audit logs completely
REVOKE UPDATE, DELETE ON audit_logs FROM PUBLIC;

-- 5. API Keys Table Policies (P7-T04-S2: Owners see own keys; Admins see all)
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY api_keys_owner_or_admin_select
  ON api_keys
  FOR SELECT
  USING (
    owner_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    OR current_setting('app.current_user_role', true) IN ('admin', 'super_admin')
  );

CREATE POLICY api_keys_owner_insert
  ON api_keys
  FOR INSERT
  WITH CHECK (
    owner_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    OR current_setting('app.current_user_role', true) IN ('admin', 'super_admin')
  );

CREATE POLICY api_keys_owner_or_admin_update
  ON api_keys
  FOR UPDATE
  USING (
    owner_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    OR current_setting('app.current_user_role', true) IN ('admin', 'super_admin')
  );
