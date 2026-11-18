-- ==============================================================================
-- WAIMS 2.0 Persistence Stores Migration (Reversible)
-- Stores: Editorial Desk, Editor Profiles, Edit Log, Manuscripts,
--         Publishing Agreements, Certificates, Cover Studio, Downloads, Scheduling
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- UP MIGRATION
-- ------------------------------------------------------------------------------

-- 1. Editorial Desk Tickets
CREATE TABLE IF NOT EXISTS editorial_desk_tickets (
    id VARCHAR(64) PRIMARY KEY,
    ticket_number VARCHAR(32) NOT NULL UNIQUE,
    submission_id VARCHAR(64) NOT NULL,
    publication_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    work_type VARCHAR(64) NOT NULL,
    language VARCHAR(16) NOT NULL DEFAULT 'en',
    author_id VARCHAR(64) NOT NULL,
    author_institution_id VARCHAR(64),
    client_id VARCHAR(64),
    column_stage VARCHAR(32) NOT NULL DEFAULT 'junior_review',
    assigned_editor_id VARCHAR(64),
    sla_due_at TIMESTAMPTZ,
    sla_auto_move_blocked BOOLEAN NOT NULL DEFAULT FALSE,
    history JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ed_tickets_column ON editorial_desk_tickets(column_stage);
CREATE INDEX IF NOT EXISTS idx_ed_tickets_editor ON editorial_desk_tickets(assigned_editor_id);
CREATE INDEX IF NOT EXISTS idx_ed_tickets_submission ON editorial_desk_tickets(submission_id);

-- 2. Edit Log (Tracked Changes & Version Diffs)
CREATE TABLE IF NOT EXISTS edit_logs (
    id VARCHAR(64) PRIMARY KEY,
    manuscript_id VARCHAR(64) NOT NULL,
    author_id VARCHAR(64) NOT NULL,
    editor_id VARCHAR(64) NOT NULL,
    action VARCHAR(32) NOT NULL,
    diff_payload JSONB NOT NULL,
    change_summary TEXT,
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_edit_logs_manuscript ON edit_logs(manuscript_id);
CREATE INDEX IF NOT EXISTS idx_edit_logs_editor ON edit_logs(editor_id);

-- 3. Manuscripts (Upload & Originality Auditing)
CREATE TABLE IF NOT EXISTS manuscripts (
    id VARCHAR(64) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    author_id VARCHAR(64) NOT NULL,
    file_path TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    mime_type VARCHAR(64) NOT NULL,
    sha256_hash VARCHAR(64) NOT NULL,
    originality_score NUMERIC(5,2),
    status VARCHAR(32) NOT NULL DEFAULT 'uploaded',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_manuscripts_author ON manuscripts(author_id);
CREATE INDEX IF NOT EXISTS idx_manuscripts_sha256 ON manuscripts(sha256_hash);

-- 4. Publishing Agreements
CREATE TABLE IF NOT EXISTS publishing_agreements (
    id VARCHAR(64) PRIMARY KEY,
    submission_id VARCHAR(64) NOT NULL,
    author_id VARCHAR(64) NOT NULL,
    version VARCHAR(32) NOT NULL,
    terms_text TEXT NOT NULL,
    accepted_at TIMESTAMPTZ,
    ip_address VARCHAR(45),
    user_agent TEXT,
    payment_status VARCHAR(32) NOT NULL DEFAULT 'pending',
    status VARCHAR(32) NOT NULL DEFAULT 'draft',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_agreements_submission ON publishing_agreements(submission_id);
CREATE INDEX IF NOT EXISTS idx_agreements_author ON publishing_agreements(author_id);

-- 5. Acceptance Certificates
CREATE TABLE IF NOT EXISTS acceptance_certificates (
    id VARCHAR(64) PRIMARY KEY,
    registration_no VARCHAR(64) NOT NULL UNIQUE,
    submission_id VARCHAR(64) NOT NULL,
    publication_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    author_name VARCHAR(255) NOT NULL,
    author_id VARCHAR(64) NOT NULL,
    sha256_digest VARCHAR(64) NOT NULL,
    pdf_url TEXT,
    svg_url TEXT,
    status VARCHAR(32) NOT NULL DEFAULT 'active',
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_certificates_regno ON acceptance_certificates(registration_no);
CREATE INDEX IF NOT EXISTS idx_certificates_pub ON acceptance_certificates(publication_id);

-- 6. Cover Designs
CREATE TABLE IF NOT EXISTS cover_designs (
    id VARCHAR(64) PRIMARY KEY,
    book_id VARCHAR(64) NOT NULL,
    variant_name VARCHAR(128) NOT NULL,
    front_image_url TEXT NOT NULL,
    spine_image_url TEXT,
    back_image_url TEXT,
    spine_width_mm NUMERIC(6,2) NOT NULL DEFAULT 0.00,
    bleed_mm NUMERIC(4,2) NOT NULL DEFAULT 3.00,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_covers_book ON cover_designs(book_id);

-- 7. Reader Downloads & Entitlements
CREATE TABLE IF NOT EXISTS reader_downloads (
    id VARCHAR(64) PRIMARY KEY,
    book_id VARCHAR(64) NOT NULL,
    user_id VARCHAR(64) NOT NULL,
    format VARCHAR(16) NOT NULL,
    entitlement_type VARCHAR(32) NOT NULL,
    download_count INTEGER NOT NULL DEFAULT 1,
    watermarked_pdf_path TEXT,
    last_downloaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_downloads_user_book ON reader_downloads(user_id, book_id);

-- 8. Scheduling Events & Bookings
CREATE TABLE IF NOT EXISTS scheduling_events (
    id VARCHAR(64) PRIMARY KEY,
    host_user_id VARCHAR(64) NOT NULL,
    client_id VARCHAR(64),
    title VARCHAR(255) NOT NULL,
    event_type VARCHAR(64) NOT NULL,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    status VARCHAR(32) NOT NULL DEFAULT 'scheduled',
    meet_link TEXT,
    ics_data TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_scheduling_host_time ON scheduling_events(host_user_id, start_time);


-- ------------------------------------------------------------------------------
-- DOWN MIGRATION (REVERSIBLE ROLLBACK)
-- ------------------------------------------------------------------------------
-- DROP TABLE IF EXISTS scheduling_events CASCADE;
-- DROP TABLE IF EXISTS reader_downloads CASCADE;
-- DROP TABLE IF EXISTS cover_designs CASCADE;
-- DROP TABLE IF EXISTS acceptance_certificates CASCADE;
-- DROP TABLE IF EXISTS publishing_agreements CASCADE;
-- DROP TABLE IF EXISTS manuscripts CASCADE;
-- DROP TABLE IF EXISTS edit_logs CASCADE;
-- DROP TABLE IF EXISTS editorial_desk_tickets CASCADE;

