import type { MonthStats } from '@aske/shared/groups';
import type {
  TelemetryErrorKind,
  TelemetryPlatform,
  TelemetryReport,
} from '@aske/shared/telemetry';
import type {
  TelemetryErrorDetail,
  TelemetryExtra,
  TelemetryHabits,
  TelemetryProfile,
} from '@aske/shared/telemetryExtra';
import { D1TelemetryDetailRepo } from './detailRepo';
import { D1TelemetryExtraRepo } from './extraRepo';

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
  errorRowsSince(
    fromDay: string,
  ): Promise<
    { hash: string; day: string; kind: TelemetryErrorKind; version: string; count: number }[]
  >;
  errorDetailsSince: D1TelemetryExtraRepo['errorDetailsSince'];
  putProfile(hash: string, profile: TelemetryProfile, now: number): Promise<void>;
  /** Upsert by (hash, month). */
  putHabits(hash: string, habits: TelemetryHabits, now: number): Promise<void>;
  /** Adds to the stored counts. */
  addErrorDetails(
    hash: string,
    day: string,
    version: string,
    details: TelemetryErrorDetail[],
  ): Promise<void>;
  listProfiles: D1TelemetryExtraRepo['listProfiles'];
  habitsSince: D1TelemetryExtraRepo['habitsSince'];
  daysSince: D1TelemetryDetailRepo['daysSince'];
  successesSince: D1TelemetryDetailRepo['successesSince'];
}

export class D1TelemetryRepo implements TelemetryRepo {
  private readonly extra: D1TelemetryExtraRepo;
  private readonly detail: D1TelemetryDetailRepo;

  constructor(private readonly db: D1Database) {
    this.extra = new D1TelemetryExtraRepo(db);
    this.detail = new D1TelemetryDetailRepo(db);
  }

  async upsertInstall(hash: string, platform: TelemetryPlatform, version: string, now: number) {
    if (await this.insertInstall(hash, platform, version, now)) return 'new';
    await this.db
      .prepare(
        `UPDATE telemetry_installs SET platform = ?2, app_version = ?3, last_seen = ?4
         WHERE install_hash = ?1`,
      )
      .bind(hash, platform, version, now)
      .run();
    return 'known';
  }

  /**
   * One transaction computes the label, inserts and records the highest label ever given, so two
   * sign-ups cannot share a number and the number of a deleted install is not handed out again.
   */
  private async insertInstall(
    hash: string,
    platform: TelemetryPlatform,
    version: string,
    now: number,
  ): Promise<boolean> {
    const [inserted] = await this.db.batch([
      this.db
        .prepare(
          `INSERT INTO telemetry_installs
           SELECT ?1, MAX(
             COALESCE((SELECT value FROM telemetry_meta WHERE key = 'last_label'), 0),
             COALESCE((SELECT MAX(label_no) FROM telemetry_installs), 0)
           ) + 1, ?2, ?3, ?4, ?4
           WHERE true
           ON CONFLICT DO NOTHING`,
        )
        .bind(hash, platform, version, now),
      this.db.prepare(
        `INSERT INTO telemetry_meta
         VALUES ('last_label', (SELECT COALESCE(MAX(label_no), 0) FROM telemetry_installs))
         ON CONFLICT(key) DO UPDATE SET value = MAX(value, excluded.value)`,
      ),
    ]);
    return (inserted?.meta.changes ?? 0) > 0;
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
      [
        'telemetry_errors',
        'telemetry_error_details',
        'telemetry_months',
        'telemetry_habits',
        'telemetry_profiles',
        'telemetry_days',
        'telemetry_successes',
        'telemetry_installs',
      ].map((table) => this.db.prepare(`DELETE FROM ${table} WHERE install_hash = ?`).bind(hash)),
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

  async errorRowsSince(fromDay: string) {
    const { results } = await this.db
      .prepare(
        `SELECT install_hash AS hash, day, kind, app_version AS version, count
         FROM telemetry_errors WHERE day >= ?
         ORDER BY day, install_hash, kind, app_version`,
      )
      .bind(fromDay)
      .all<{
        hash: string;
        day: string;
        kind: TelemetryErrorKind;
        version: string;
        count: number;
      }>();
    return results;
  }

  errorDetailsSince(fromDay: string) {
    return this.extra.errorDetailsSince(fromDay);
  }

  putProfile(hash: string, profile: TelemetryProfile, now: number) {
    return this.extra.putProfile(hash, profile, now);
  }

  putHabits(hash: string, habits: TelemetryHabits, now: number) {
    return this.extra.putHabits(hash, habits, now);
  }

  addErrorDetails(hash: string, day: string, version: string, details: TelemetryErrorDetail[]) {
    return this.extra.addErrorDetails(hash, day, version, details);
  }

  putExtra(hash: string, day: string, version: string, extra: TelemetryExtra, now: number) {
    return this.extra.putExtra(hash, day, version, extra, now);
  }

  listProfiles() {
    return this.extra.listProfiles();
  }

  habitsSince(fromMonth: string) {
    return this.extra.habitsSince(fromMonth);
  }

  daysSince(fromDay: string) {
    return this.detail.daysSince(fromDay);
  }

  successesSince(fromDay: string) {
    return this.detail.successesSince(fromDay);
  }
}
