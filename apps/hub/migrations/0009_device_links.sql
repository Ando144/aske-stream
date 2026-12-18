-- "Connect from my phone": a mailbox that holds, for a few minutes, one encrypted envelope.
-- The Hub cannot read it; no IP, name or device is stored.
CREATE TABLE device_links (
  id TEXT PRIMARY KEY,
  envelope TEXT,
  expires_at INTEGER NOT NULL
);
CREATE INDEX device_links_expires ON device_links (expires_at);
