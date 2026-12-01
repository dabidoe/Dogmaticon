-- Dogmaticon Minimal X Bot POC State (D1)
-- Supports opt-outs, dry-run / manual-approval queue, and hard $5 X API spend cap.

CREATE TABLE IF NOT EXISTS bot_opt_outs (
  user_id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bot_queue (
  mention_id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL,
  parent_tweet_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('dry_run', 'pending_approval', 'approved', 'rejected', 'posted')),
  reply_text TEXT NOT NULL,
  est_x_cents REAL NOT NULL DEFAULT 0,
  posted_reply_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_bot_queue_status_created
  ON bot_queue (status, created_at DESC);

CREATE TABLE IF NOT EXISTS bot_x_spend (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  spent_cents REAL NOT NULL DEFAULT 0,
  read_count INTEGER NOT NULL DEFAULT 0,
  write_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
