import type { TelemetryErrorKind } from '@aske/shared/telemetry';
import { D1TelemetryDetailRepo } from './detailRepo';
import type {
  TelemetryErrorCause,
  TelemetryErrorDetail,
  TelemetryExtra,
  TelemetryHabits,
  TelemetryProfile,
} from '@aske/shared/telemetryExtra';

/** Storage of the data that is only sent with the extended consent. */
export class D1TelemetryExtraRepo {
  constructor(private readonly db: D1Database) {}

  private profileStatement(hash: string, profile: TelemetryProfile, now: number) {
    return this.db
      .prepare(
        `INSERT INTO telemetry_profiles (install_hash, profile_json, updated_at)
         VALUES (?1, ?2, ?3)
         ON CONFLICT(install_hash) DO UPDATE SET profile_json = ?2, updated_at = ?3`,
      )
      .bind(hash, JSON.stringify(profile), now);
  }

  private habitsStatement(hash: string, habits: TelemetryHabits, now: number) {
    return this.db
      .prepare(
        `INSERT INTO telemetry_habits (install_hash, month, habits_json, updated_at)
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(install_hash, month) DO UPDATE SET habits_json = ?3, updated_at = ?4`,
      )
      .bind(hash, habits.month, JSON.stringify(habits), now);
  }

  private detailStatements(
    hash: string,
    day: string,
    version: string,
    details: TelemetryErrorDetail[],
  ) {
    return details
      .filter(({ count }) => count > 0)
      .map(({ area, cause, count }) =>
        this.db
          .prepare(
            `INSERT INTO telemetry_error_details (install_hash, day, area, cause, app_version, count)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(install_hash, day, area, cause, app_version)
             DO UPDATE SET count = count + ?6`,
          )
          .bind(hash, day, area, cause, version, count),
      );
  }

  /** Everything in one batch, so a failure cannot leave half a report stored. */
  async putExtra(hash: string, day: string, version: string, extra: TelemetryExtra, now: number) {
    await this.db.batch([
      this.profileStatement(hash, extra.profile, now),
      ...extra.habits.map((habits) => this.habitsStatement(hash, habits, now)),
      ...this.detailStatements(hash, day, version, extra.errors),
      ...(extra.detail
        ? new D1TelemetryDetailRepo(this.db).statements(hash, day, version, extra.detail)
        : []),
    ]);
  }

  async putProfile(hash: string, profile: TelemetryProfile, now: number): Promise<void> {
    await this.profileStatement(hash, profile, now).run();
  }

  async putHabits(hash: string, habits: TelemetryHabits, now: number): Promise<void> {
    await this.habitsStatement(hash, habits, now).run();
  }

  async addErrorDetails(
    hash: string,
    day: string,
    version: string,
    details: TelemetryErrorDetail[],
  ): Promise<void> {
    const statements = this.detailStatements(hash, day, version, details);
    if (statements.length > 0) await this.db.batch(statements);
  }

  async listProfiles() {
    const { results } = await this.db
      .prepare(
        `SELECT install_hash AS hash, profile_json AS json, updated_at AS updatedAt
         FROM telemetry_profiles`,
      )
      .all<{ hash: string; json: string; updatedAt: number }>();
    return results.map(({ hash, json, updatedAt }) => ({
      hash,
      profile: JSON.parse(json) as TelemetryProfile,
      updatedAt,
    }));
  }

  async habitsSince(fromMonth: string) {
    const { results } = await this.db
      .prepare(
        `SELECT install_hash AS hash, habits_json AS json
         FROM telemetry_habits WHERE month >= ? ORDER BY month`,
      )
      .bind(fromMonth)
      .all<{ hash: string; json: string }>();
    return results.map(({ hash, json }) => ({ hash, habits: JSON.parse(json) as TelemetryHabits }));
  }

  async errorDetailsSince(fromDay: string) {
    const { results } = await this.db
      .prepare(
        `SELECT install_hash AS hash, day, area, cause, app_version AS version, count
         FROM telemetry_error_details WHERE day >= ?
         ORDER BY day, install_hash, area, cause, app_version`,
      )
      .bind(fromDay)
      .all<{
        hash: string;
        day: string;
        area: TelemetryErrorKind;
        cause: TelemetryErrorCause;
        version: string;
        count: number;
      }>();
    return results;
  }
}
