-- Reversible migration 0006: Lane B domain stores persistence
-- UP
CREATE TABLE IF NOT EXISTS editorial_desk_tickets (
  id TEXT PRIMARY KEY,
  ticket_number TEXT NOT NULL UNIQUE,
  submission_id TEXT NOT NULL,
  publication_id TEXT NOT NULL,
  title TEXT NOT NULL,
  work_type TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  stream TEXT,
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_institution_id TEXT,
  client_id TEXT,
  weight_points INTEGER NOT NULL DEFAULT 1,
  column_stage TEXT NOT NULL DEFAULT 'new',
  stages JSONB NOT NULL DEFAULT '["junior_review"]'::jsonb,
  current_stage_index INTEGER NOT NULL DEFAULT 0,
  current_stage TEXT,
  assigned_editor_id TEXT,
  assigned_editor_name TEXT,
  due_at TIMESTAMPTZ,
  stage_started_at TIMESTAMPTZ,
  sla_warning_sent_at TIMESTAMPTZ,
  sla_overdue_at TIMESTAMPTZ,
  sla_auto_move_blocked_by_admin BOOLEAN NOT NULL DEFAULT FALSE,
  history JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ed_tickets_column ON editorial_desk_tickets (column_stage);
CREATE INDEX IF NOT EXISTS idx_ed_tickets_editor ON editorial_desk_tickets (assigned_editor_id);
CREATE INDEX IF NOT EXISTS idx_ed_tickets_submission ON editorial_desk_tickets (submission_id);

CREATE TABLE IF NOT EXISTS edit_suggestions (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL,
  document_id TEXT NOT NULL,
  suggested_by TEXT NOT NULL,
  suggested_by_name TEXT NOT NULL,
  stage TEXT NOT NULL,
  kind TEXT NOT NULL,
  range_start INTEGER NOT NULL,
  range_end INTEGER NOT NULL,
  original_text TEXT NOT NULL DEFAULT '',
  suggested_html TEXT NOT NULL DEFAULT '',
  suggested_text TEXT NOT NULL DEFAULT '',
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  decided_by TEXT,
  decided_at TIMESTAMPTZ,
  decision_note TEXT,
  resulting_version INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_edit_suggestions_ticket ON edit_suggestions (ticket_id);
CREATE INDEX IF NOT EXISTS idx_edit_suggestions_status ON edit_suggestions (status);

CREATE TABLE IF NOT EXISTS edit_trail_entries (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL,
  type TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  stage TEXT,
  body_html TEXT NOT NULL DEFAULT '',
  body_text TEXT NOT NULL DEFAULT '',
  suggestion_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_edit_trail_ticket ON edit_trail_entries (ticket_id);

CREATE TABLE IF NOT EXISTS edit_ticket_contexts (
  ticket_id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  assigned_editor_ids JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS uploaded_manuscripts (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  book_id TEXT,
  title TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL DEFAULT 'converted',
  ocr_applied BOOLEAN NOT NULL DEFAULT FALSE,
  chapters JSONB NOT NULL DEFAULT '[]'::jsonb,
  detected_isbns JSONB NOT NULL DEFAULT '[]'::jsonb,
  has_already_published_flag BOOLEAN NOT NULL DEFAULT FALSE,
  declaration JSONB,
  similarity_check JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_manuscripts_owner ON uploaded_manuscripts (owner_id);

CREATE TABLE IF NOT EXISTS publishing_agreement_versions (
  version TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  plain_summary JSONB NOT NULL DEFAULT '[]'::jsonb,
  body_markdown TEXT NOT NULL,
  sha256_checksum TEXT NOT NULL,
  legal_status TEXT NOT NULL,
  is_not_for_production BOOLEAN NOT NULL DEFAULT TRUE,
  effective_from TIMESTAMPTZ NOT NULL,
  updated_by TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS agreement_acceptances (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  submission_id TEXT NOT NULL,
  publication_id TEXT NOT NULL,
  agreement_version TEXT NOT NULL,
  agreement_checksum TEXT NOT NULL,
  accepted_at TIMESTAMPTZ NOT NULL,
  ip_address TEXT,
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_acceptances_sub ON agreement_acceptances (submission_id);
CREATE INDEX IF NOT EXISTS idx_acceptances_user ON agreement_acceptances (user_id);

CREATE TABLE IF NOT EXISTS publishing_orders (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL,
  publication_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  plan_id TEXT NOT NULL,
  plan_name TEXT NOT NULL,
  base_amount_inr INTEGER NOT NULL,
  gst_amount_inr INTEGER NOT NULL,
  total_amount_inr INTEGER NOT NULL,
  agreement_acceptance_id TEXT NOT NULL,
  agreement_version TEXT NOT NULL,
  payment_reference TEXT NOT NULL,
  status TEXT NOT NULL,
  isbn_status TEXT NOT NULL,
  isbn TEXT,
  is_publicly_visible BOOLEAN NOT NULL DEFAULT TRUE,
  paid_at TIMESTAMPTZ NOT NULL,
  published_at TIMESTAMPTZ,
  breach_cancellation JSONB
);

CREATE INDEX IF NOT EXISTS idx_pub_orders_sub ON publishing_orders (submission_id);
CREATE INDEX IF NOT EXISTS idx_pub_orders_author ON publishing_orders (author_id);

CREATE TABLE IF NOT EXISTS acceptance_certificates (
  id TEXT PRIMARY KEY,
  registration_number TEXT NOT NULL UNIQUE,
  submission_id TEXT NOT NULL,
  publication_id TEXT NOT NULL,
  title TEXT NOT NULL,
  work_type TEXT NOT NULL,
  authors JSONB NOT NULL,
  approving_role TEXT NOT NULL,
  peer_reviewed BOOLEAN NOT NULL DEFAULT FALSE,
  isbn TEXT,
  doi TEXT,
  accepted_at TIMESTAMPTZ NOT NULL,
  verify_url TEXT NOT NULL,
  qr_payload TEXT NOT NULL,
  badge_credential_id TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  revoked_at TIMESTAMPTZ,
  revoked_by TEXT,
  revocationReason TEXT,
  issued_by TEXT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_certificates_regno ON acceptance_certificates (registration_number);
CREATE INDEX IF NOT EXISTS idx_certificates_sub ON acceptance_certificates (submission_id);

CREATE TABLE IF NOT EXISTS cover_designs (
  id TEXT PRIMARY KEY,
  book_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  template_id TEXT NOT NULL,
  page_count INTEGER NOT NULL,
  paper_stock TEXT NOT NULL,
  binding_type TEXT NOT NULL,
  geometry JSONB NOT NULL,
  focal_point JSONB NOT NULL,
  layers JSONB NOT NULL DEFAULT '[]'::jsonb,
  dpi_report JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cover_designs_book ON cover_designs (book_id);

CREATE TABLE IF NOT EXISTS cover_assets (
  id TEXT PRIMARY KEY,
  book_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  width_px INTEGER NOT NULL,
  height_px INTEGER NOT NULL,
  original_width_px INTEGER,
  original_height_px INTEGER,
  effective_dpi INTEGER NOT NULL,
  meets_print_dpi BOOLEAN NOT NULL,
  metadata_stripped BOOLEAN NOT NULL DEFAULT TRUE,
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  sha256 TEXT NOT NULL,
  signed_url TEXT,
  createdAt TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cover_assets_book ON cover_assets (book_id);

CREATE TABLE IF NOT EXISTS downloads_print_catalog (
  book_id TEXT PRIMARY KEY,
  slug TEXT,
  owner_id TEXT NOT NULL,
  title TEXT NOT NULL,
  author_name TEXT NOT NULL,
  isbn TEXT,
  is_paid BOOLEAN NOT NULL DEFAULT FALSE,
  allow_download BOOLEAN NOT NULL DEFAULT TRUE,
  buyer_orders_by_user_id JSONB NOT NULL DEFAULT '{}'::jsonb,
  member_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  chapters JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_downloads_catalog_slug ON downloads_print_catalog (slug);

CREATE TABLE IF NOT EXISTS scheduling_bookings (
  id TEXT PRIMARY KEY,
  host_id TEXT NOT NULL,
  guest_id TEXT NOT NULL,
  guest_email TEXT NOT NULL,
  guest_name TEXT NOT NULL,
  type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed',
  start_utc TIMESTAMPTZ NOT NULL,
  end_utc TIMESTAMPTZ NOT NULL,
  host_timezone TEXT NOT NULL,
  guest_timezone TEXT NOT NULL,
  notes TEXT,
  meeting_link TEXT,
  meeting_provider TEXT NOT NULL DEFAULT 'unassigned',
  calendar_event_id TEXT,
  ics_content TEXT NOT NULL,
  reminders JSONB NOT NULL DEFAULT '[]'::jsonb,
  cancel_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scheduling_host ON scheduling_bookings (host_id, start_utc);

CREATE TABLE IF NOT EXISTS public_events (
  slug TEXT PRIMARY KEY,
  id TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  format TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  location_name TEXT,
  location_url TEXT,
  registration_url TEXT,
  organizer_name TEXT NOT NULL,
  categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public_event_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  min_qrate_grade TEXT,
  max_nominees INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Row-Level Security
ALTER TABLE editorial_desk_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE edit_suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE edit_trail_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE edit_ticket_contexts ENABLE ROW LEVEL SECURITY;
ALTER TABLE uploaded_manuscripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE publishing_agreement_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE agreement_acceptances ENABLE ROW LEVEL SECURITY;
ALTER TABLE publishing_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE acceptance_certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE cover_designs ENABLE ROW LEVEL SECURITY;
ALTER TABLE cover_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE downloads_print_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE scheduling_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public_event_categories ENABLE ROW LEVEL SECURITY;
