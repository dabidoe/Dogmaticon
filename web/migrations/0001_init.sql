-- Dogmaticon D1 Schema (v1)
-- Explicit public/private visibility + creator access token hashes + global spend caps.

CREATE TABLE IF NOT EXISTS records (
  slug TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('swap', 'xray', 'crucible')),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'public')),
  access_token_hash TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'community',
  payload_json TEXT NOT NULL,
  art_key TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_records_visibility_created
  ON records (visibility, created_at DESC);

CREATE TABLE IF NOT EXISTS spend_ledger (
  period_type TEXT NOT NULL CHECK (period_type IN ('day', 'month')),
  period_key TEXT NOT NULL,
  estimated_cents INTEGER NOT NULL DEFAULT 0,
  request_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (period_type, period_key)
);

CREATE TABLE IF NOT EXISTS ip_quotas (
  ip_hash TEXT NOT NULL,
  day_key TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (ip_hash, day_key)
);
