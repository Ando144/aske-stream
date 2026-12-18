-- SoundCloud and Bandcamp tracks: the old CHECK only allowed 'youtube' and 'file', and SQLite
-- cannot alter a CHECK, so the table is rebuilt. Dropping `tracks` cascades into playlist_tracks,
-- so its rows are parked in a backup table and restored afterwards.
CREATE TABLE playlist_tracks_backup AS SELECT * FROM playlist_tracks;

CREATE TABLE tracks_new (
  id           TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  artist       TEXT NOT NULL DEFAULT '',
  album        TEXT NOT NULL DEFAULT '',
  duration_ms  INTEGER NOT NULL CHECK (duration_ms > 0),
  size_bytes   INTEGER NOT NULL CHECK (size_bytes > 0),
  bitrate_kbps INTEGER,
  mime         TEXT NOT NULL DEFAULT 'audio/ogg',
  audio_key    TEXT NOT NULL,
  cover_key    TEXT,
  source       TEXT CHECK (source IN ('youtube', 'file', 'soundcloud', 'bandcamp')),
  source_ref   TEXT,
  liked_at     INTEGER,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  kind         TEXT NOT NULL DEFAULT 'music' CHECK (kind IN ('music', 'podcast')),
  upload_id    TEXT
);

INSERT INTO tracks_new (id, title, artist, album, duration_ms, size_bytes, bitrate_kbps, mime,
                        audio_key, cover_key, source, source_ref, liked_at, created_at, updated_at,
                        kind, upload_id)
SELECT id, title, artist, album, duration_ms, size_bytes, bitrate_kbps, mime,
       audio_key, cover_key, source, source_ref, liked_at, created_at, updated_at,
       kind, upload_id
FROM tracks;

DROP TABLE tracks;
ALTER TABLE tracks_new RENAME TO tracks;

CREATE UNIQUE INDEX idx_tracks_source_ref ON tracks (source, source_ref) WHERE source_ref IS NOT NULL;
CREATE INDEX idx_tracks_created ON tracks (created_at);
CREATE INDEX idx_tracks_liked ON tracks (liked_at) WHERE liked_at IS NOT NULL;
CREATE INDEX idx_tracks_kind ON tracks (kind);
CREATE INDEX idx_tracks_upload_id ON tracks (upload_id);

INSERT INTO playlist_tracks SELECT * FROM playlist_tracks_backup;
DROP TABLE playlist_tracks_backup;
