CREATE TABLE telemetry_profiles (install_hash TEXT PRIMARY KEY, profile_json TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE telemetry_habits (install_hash TEXT NOT NULL, month TEXT NOT NULL, habits_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL, PRIMARY KEY (install_hash, month));
CREATE INDEX telemetry_habits_month ON telemetry_habits(month);
CREATE TABLE telemetry_error_details (install_hash TEXT NOT NULL, day TEXT NOT NULL, area TEXT NOT NULL,
  cause TEXT NOT NULL, app_version TEXT NOT NULL, count INTEGER NOT NULL,
  PRIMARY KEY (install_hash, day, area, cause, app_version));
CREATE INDEX telemetry_error_details_day ON telemetry_error_details(day);
CREATE TABLE telemetry_meta (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
INSERT INTO telemetry_meta (key, value) SELECT 'last_label', COALESCE(MAX(label_no), 0) FROM telemetry_installs;
