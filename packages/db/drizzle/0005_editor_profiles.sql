-- Reversible migration 0005: Editor roles, profiles & dedicated client POC mappings (P2-T22)
-- UP
CREATE TABLE IF NOT EXISTS editor_profiles (
  user_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'junior' CHECK (tier IN ('junior', 'senior')),
  languages JSONB NOT NULL DEFAULT '["en"]'::jsonb,
  streams JSONB NOT NULL DEFAULT '[]'::jsonb,
  weekly_capacity_points INTEGER NOT NULL DEFAULT 20 CHECK (weekly_capacity_points > 0),
  current_load_points INTEGER NOT NULL DEFAULT 0 CHECK (current_load_points >= 0),
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'busy', 'on_leave')),
  leave_until TIMESTAMPTZ,
  institution_id TEXT,
  avg_turnaround_hours DOUBLE PRECISION NOT NULL DEFAULT 0,
  approvals_count INTEGER NOT NULL DEFAULT 0,
  changes_requested_count INTEGER NOT NULL DEFAULT 0,
  last_assigned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_editor_profiles_tier_status
  ON editor_profiles (tier, status);

CREATE TABLE IF NOT EXISTS editor_dedicated_clients (
  client_id TEXT PRIMARY KEY,
  client_name TEXT NOT NULL,
  client_type TEXT NOT NULL DEFAULT 'institution' CHECK (client_type IN ('institution', 'enterprise')),
  primary_editor_id TEXT NOT NULL REFERENCES editor_profiles(user_id) ON DELETE RESTRICT,
  backup_editor_id TEXT REFERENCES editor_profiles(user_id) ON DELETE SET NULL,
  updated_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_editor_dedicated_clients_primary
  ON editor_dedicated_clients (primary_editor_id);

ALTER TABLE editor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE editor_dedicated_clients ENABLE ROW LEVEL SECURITY;

-- DOWN (manual rollback):
-- DROP TABLE IF EXISTS editor_dedicated_clients;
-- DROP TABLE IF EXISTS editor_profiles;
