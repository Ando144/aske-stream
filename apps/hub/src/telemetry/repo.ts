import type { MonthStats } from '@aske/shared/groups';
import type {
  TelemetryErrorKind,
  TelemetryPlatform,
  TelemetryReport,
} from '@aske/shared/telemetry';

export interface TelemetryRepo {
  upsertInstall(
    hash: string,
    platform: TelemetryPlatform,
    version: string,
    now: number,
  ): Promise<'new' | 'known'>;
  countInstalls(): Promise<number>;
  putMonth(hash: string, stats: MonthStats, now: number): Promise<void>;
  addErrors(
    hash: string,
    day: string,
    version: string,
    errors: TelemetryReport['errors'],
  ): Promise<void>;
  erase(hash: string): Promise<void>;
  listInstalls(): Promise<
    {
      hash: string;
      label: number;
      platform: TelemetryPlatform;
      version: string;
      firstSeen: number;
      lastSeen: number;
    }[]
  >;
  monthsSince(fromMonth: string): Promise<{ hash: string; month: string; statsJson: string }[]>;
  errorsSince(
    fromDay: string,
  ): Promise<{ kind: TelemetryErrorKind; version: string; count: number }[]>;
}

export class D1TelemetryRepo implements TelemetryRepo {
  constructor(private readonly db: D1Database) {}

  async upsertInstall(hash: string, platform: TelemetryPlatform, version: string, now: number) {
    // One statement computes the label and inserts, so two sign-ups cannot take the same number.
    const inserted = await this.db
      .prepare(
        `INSERT INTO telemetry_installs
         SELECT ?1, COALESCE(MAX(label_no), 0) + 1, ?2, ?3, ?4, ?4 FROM telemetry_installs
         WHERE true
         ON CONFLICT(install_hash) DO NOTHING`,
      )
      .bind(hash, platform, version, now)
      .run();
    if (inserted.meta.changes > 0) return 'new';
    await this.db
      .prepare(
        `UPDATE telemetry_installs SET platform = ?2, app_version = ?3, last_seen = ?4
         WHERE install_hash = ?1`,
      )
      .bind(hash, platform, version, now)
      .run();
    return 'known';
  }

  async countInstalls(): Promise<number> {
    const row = await this.db
      .prepare('SELECT COUNT(*) AS n FROM telemetry_installs')
      .first<{ n: number }>();
    return row?.n ?? 0;
  }

  async putMonth(hash: string, stats: MonthStats, now: number): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO telemetry_months (install_hash, month, stats_json, updated_at)
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(install_hash, month) DO UPDATE SET stats_json = ?3, updated_at = ?4`,
      )
      .bind(hash, stats.month, JSON.stringify(stats), now)
      .run();
  }

  async addErrors(
    hash: string,
    day: string,
    version: string,
    errors: TelemetryReport['errors'],
  ): Promise<void> {
    const statements = Object.entries(errors)
      .filter(([, count]) => count > 0)
      .map(([kind, count]) =>
        this.db
          .prepare(
            `INSERT INTO telemetry_errors (install_hash, day, kind, app_version, count)
             VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(install_hash, day, kind, app_version) DO UPDATE SET count = count + ?5`,
          )
          .bind(hash, day, kind, version, count),
      );
    if (statements.length > 0) await this.db.batch(statements);
  }

  async erase(hash: string): Promise<void> {
    await this.db.batch(
      ['telemetry_errors', 'telemetry_months', 'telemetry_installs'].map((table) =>
        this.db.prepare(`DELETE FROM ${table} WHERE install_hash = ?`).bind(hash),
      ),
    );
  }

  async listInstalls() {
    const { results } = await this.db
      .prepare(
        `SELECT install_hash AS hash, label_no AS label, platform, app_version AS version,
                first_seen AS firstSeen, last_seen AS lastSeen
         FROM telemetry_installs ORDER BY label_no`,
      )
      .all<{
        hash: string;
        label: number;
        platform: TelemetryPlatform;
        version: string;
        firstSeen: number;
        lastSeen: number;
      }>();
    return results;
  }

  async monthsSince(fromMonth: string) {
    const { results } = await this.db
      .prepare(
        `SELECT install_hash AS hash, month, stats_json AS statsJson
         FROM telemetry_months WHERE month >= ? ORDER BY month`,
      )
      .bind(fromMonth)
      .all<{ hash: string; month: string; statsJson: string }>();
    return results;
  }

  async errorsSince(fromDay: string) {
    const { results } = await this.db
      .prepare(
        `SELECT kind, app_version AS version, SUM(count) AS count
         FROM telemetry_errors WHERE day >= ?
         GROUP BY kind, app_version ORDER BY kind, app_version`,
      )
      .bind(fromDay)
      .all<{ kind: TelemetryErrorKind; version: string; count: number }>();
    return results;
  }
}
