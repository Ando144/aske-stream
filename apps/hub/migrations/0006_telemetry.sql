CREATE TABLE telemetry_installs (
  install_hash TEXT PRIMARY KEY, label_no INTEGER NOT NULL UNIQUE,
  platform TEXT NOT NULL, app_version TEXT NOT NULL,
  first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL);
CREATE TABLE telemetry_months (
  install_hash TEXT NOT NULL, month TEXT NOT NULL, stats_json TEXT NOT NULL, updated_at INTEGER NOT NULL,
  PRIMARY KEY (install_hash, month));
CREATE INDEX telemetry_months_month ON telemetry_months(month);
CREATE TABLE telemetry_errors (
  install_hash TEXT NOT NULL, day TEXT NOT NULL, kind TEXT NOT NULL, app_version TEXT NOT NULL,
  count INTEGER NOT NULL, PRIMARY KEY (install_hash, day, kind, app_version));
CREATE INDEX telemetry_errors_day ON telemetry_errors(day);
