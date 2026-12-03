-- Expand records.kind CHECK constraint to allow 'belief' and 'transform' from /api/chat.
-- SQLite requires a table rebuild to alter a CHECK constraint.

CREATE TABLE records_new (
  slug TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('swap', 'xray', 'crucible', 'belief', 'transform')),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'public')),
  access_token_hash TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'community',
  payload_json TEXT NOT NULL,
  art_key TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO records_new (slug, kind, visibility, access_token_hash, title, category, payload_json, art_key, created_at, updated_at)
SELECT slug, kind, visibility, access_token_hash, title, category, payload_json, art_key, created_at, updated_at
FROM records;

DROP TABLE records;
ALTER TABLE records_new RENAME TO records;

CREATE INDEX IF NOT EXISTS idx_records_visibility_created
  ON records (visibility, created_at DESC);
