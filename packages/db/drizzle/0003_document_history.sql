-- UP MIGRATION: Document Live State, Yjs CRDT Binary State & Version Snapshots (Queue v5 Item 3)
-- Flag: NEEDS OWNER APPROVAL (new schema tables + RLS)

CREATE TABLE IF NOT EXISTS document_states (
  document_id TEXT PRIMARY KEY,
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL DEFAULT 'chapter',
  title TEXT NOT NULL DEFAULT 'Untitled Chapter',
  content_json TEXT NOT NULL,
  content_text TEXT NOT NULL DEFAULT '',
  word_count INTEGER NOT NULL DEFAULT 0,
  character_count INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  yjs_state_base64 TEXT,
  last_edited_by_id TEXT NOT NULL,
  last_edited_by_name TEXT NOT NULL,
  last_edited_by_role TEXT NOT NULL,
  last_edited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS document_states_owner_idx ON document_states(owner_id);

CREATE TABLE IF NOT EXISTS document_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id TEXT NOT NULL REFERENCES document_states(document_id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL DEFAULT 'chapter',
  version INTEGER NOT NULL,
  trigger TEXT NOT NULL DEFAULT 'manual',
  title TEXT NOT NULL,
  content_json TEXT NOT NULL,
  content_text TEXT NOT NULL DEFAULT '',
  word_count INTEGER NOT NULL DEFAULT 0,
  character_count INTEGER NOT NULL DEFAULT 0,
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL,
  metadata_json TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS document_snapshots_doc_ver_idx ON document_snapshots(document_id, version);
CREATE INDEX IF NOT EXISTS document_snapshots_doc_created_idx ON document_snapshots(document_id, created_at);

ALTER TABLE document_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_snapshots ENABLE ROW LEVEL SECURITY;

-- DOWN MIGRATION (reversible):
-- DROP TABLE IF EXISTS document_snapshots;
-- DROP TABLE IF EXISTS document_states;
