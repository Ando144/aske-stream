-- One row per connected device, so a session can be closed without changing the access key.
-- Only a random or hashed id is stored, never the token or its signature.
-- Closed rows stay (ended_at) so that a v1 token cannot register itself again.
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  key_tag TEXT NOT NULL,
  name TEXT,
  kind TEXT NOT NULL DEFAULT 'browser',
  os TEXT NOT NULL DEFAULT '',
  label TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  last_used_at INTEGER NOT NULL,
  ended_at INTEGER,
  ended_reason TEXT CHECK (ended_reason IN ('revoked', 'logout'))
);
