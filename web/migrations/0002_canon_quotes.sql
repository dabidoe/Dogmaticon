-- Dogmaticon Canon Schema (v1.1 — Lightweight Quotation Engine inside existing D1)
-- Zero paid APIs, zero separate vector database. Starts with SQLite FTS5 + tag retrieval.
-- Strictly distinguishes authentic historical quotations from paraphrases, disputed
-- attributions, and labeled Apocrypha parody.

CREATE TABLE IF NOT EXISTS canon_quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author TEXT NOT NULL,
  text TEXT NOT NULL,
  source_work TEXT,
  source_location TEXT,
  tradition TEXT NOT NULL DEFAULT 'general',
  tags TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL CHECK (
    verification_status IN ('authentic', 'paraphrase', 'disputed', 'apocrypha_parody')
  ),
  source_dataset TEXT NOT NULL DEFAULT 'curated',
  license TEXT NOT NULL DEFAULT 'public_domain',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_canon_author ON canon_quotes (author);
CREATE INDEX IF NOT EXISTS idx_canon_tradition ON canon_quotes (tradition);
CREATE INDEX IF NOT EXISTS idx_canon_status ON canon_quotes (verification_status);

CREATE VIRTUAL TABLE IF NOT EXISTS canon_quotes_fts USING fts5(
  author,
  text,
  source_work,
  tradition,
  tags,
  content='canon_quotes',
  content_rowid='id'
);

CREATE TRIGGER IF NOT EXISTS canon_quotes_ai AFTER INSERT ON canon_quotes BEGIN
  INSERT INTO canon_quotes_fts(rowid, author, text, source_work, tradition, tags)
  VALUES (new.id, new.author, new.text, new.source_work, new.tradition, new.tags);
END;

CREATE TRIGGER IF NOT EXISTS canon_quotes_ad AFTER DELETE ON canon_quotes BEGIN
  INSERT INTO canon_quotes_fts(canon_quotes_fts, rowid, author, text, source_work, tradition, tags)
  VALUES ('delete', old.id, old.author, old.text, old.source_work, old.tradition, old.tags);
END;

CREATE TRIGGER IF NOT EXISTS canon_quotes_au AFTER UPDATE ON canon_quotes BEGIN
  INSERT INTO canon_quotes_fts(canon_quotes_fts, rowid, author, text, source_work, tradition, tags)
  VALUES ('delete', old.id, old.author, old.text, old.source_work, old.tradition, old.tags);
  INSERT INTO canon_quotes_fts(rowid, author, text, source_work, tradition, tags)
  VALUES (new.id, new.author, new.text, new.source_work, new.tradition, new.tags);
END;
