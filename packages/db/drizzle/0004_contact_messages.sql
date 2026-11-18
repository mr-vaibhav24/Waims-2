-- Reversible migration 0004: Contact inbox persistence (Queue v6 #8)
-- UP
CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic TEXT NOT NULL DEFAULT 'general',
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  organisation TEXT,
  message TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  read_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_created_at
  ON contact_messages (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_contact_messages_read
  ON contact_messages (read, created_at DESC);

ALTER TABLE contact_messages ENABLE ROW LEVEL SECURITY;

-- DOWN (manual rollback):
-- DROP TABLE IF EXISTS contact_messages;
