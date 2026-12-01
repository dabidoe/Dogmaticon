-- Dogmaticon Social Bot State (Bluesky ATProto + X API v2)
-- Supports idempotent mention tracking, parent-post deduplication caching,
-- and per-handle daily cooldowns to protect inference spend.

CREATE TABLE IF NOT EXISTS bot_cursors (
  platform TEXT PRIMARY KEY,
  cursor TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bot_replies (
  platform TEXT NOT NULL,
  mention_id TEXT NOT NULL,
  parent_id TEXT NOT NULL,
  author_handle TEXT NOT NULL,
  mode TEXT NOT NULL,
  slug TEXT,
  reply_id TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (platform, mention_id)
);

CREATE TABLE IF NOT EXISTS bot_parent_cache (
  platform TEXT NOT NULL,
  parent_id TEXT NOT NULL,
  mode_key TEXT NOT NULL,
  slug TEXT NOT NULL,
  compact_reply TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (platform, parent_id, mode_key)
);

CREATE TABLE IF NOT EXISTS bot_handle_quotas (
  platform TEXT NOT NULL,
  author_handle TEXT NOT NULL,
  day_key TEXT NOT NULL,
  reply_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (platform, author_handle, day_key)
);
