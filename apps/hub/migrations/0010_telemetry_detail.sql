-- Day by day totals (no songs), only from people who accepted the updated policy. Kept 90 days.
CREATE TABLE telemetry_days (install_hash TEXT NOT NULL, day TEXT NOT NULL, minutes INTEGER NOT NULL,
  plays INTEGER NOT NULL, skipped INTEGER NOT NULL, offline_minutes INTEGER NOT NULL,
  PRIMARY KEY (install_hash, day));
CREATE INDEX telemetry_days_day ON telemetry_days(day);
-- Downloads and saves that went well, to compare with telemetry_errors.
CREATE TABLE telemetry_successes (install_hash TEXT NOT NULL, day TEXT NOT NULL, kind TEXT NOT NULL,
  app_version TEXT NOT NULL, count INTEGER NOT NULL,
  PRIMARY KEY (install_hash, day, kind, app_version));
CREATE INDEX telemetry_successes_day ON telemetry_successes(day);
