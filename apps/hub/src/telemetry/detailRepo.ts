import type {
  TelemetryDay,
  TelemetryDetail,
  TelemetrySuccessKind,
} from '@aske/shared/telemetryDetail';

export type DayRow = TelemetryDay & { hash: string };
export interface SuccessRow {
  hash: string;
  day: string;
  kind: TelemetrySuccessKind;
  version: string;
  count: number;
}

/** Storage of the data that is only sent after accepting the updated policy. */
export class D1TelemetryDetailRepo {
  constructor(private readonly db: D1Database) {}

  /** `today` is the day of the report; the listening days come inside `detail`. */
  statements(hash: string, today: string, version: string, detail: TelemetryDetail) {
    const days = detail.days.map((d) =>
      this.db
        .prepare(
          `INSERT INTO telemetry_days (install_hash, day, minutes, plays, skipped, offline_minutes)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6)
           ON CONFLICT(install_hash, day)
           DO UPDATE SET minutes = ?3, plays = ?4, skipped = ?5, offline_minutes = ?6`,
        )
        .bind(hash, d.day, d.minutes, d.plays, d.skipped, d.offlineMinutes),
    );
    const successes = Object.entries(detail.successes)
      .filter(([, count]) => count > 0)
      .map(([kind, count]) =>
        this.db
          .prepare(
            `INSERT INTO telemetry_successes (install_hash, day, kind, app_version, count)
             VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(install_hash, day, kind, app_version) DO UPDATE SET count = count + ?5`,
          )
          .bind(hash, today, kind, version, count),
      );
    return [...days, ...successes];
  }

  async daysSince(fromDay: string): Promise<DayRow[]> {
    const { results } = await this.db
      .prepare(
        `SELECT install_hash AS hash, day, minutes, plays, skipped,
                offline_minutes AS offlineMinutes
         FROM telemetry_days WHERE day >= ? ORDER BY day, install_hash`,
      )
      .bind(fromDay)
      .all<DayRow>();
    return results;
  }

  async successesSince(fromDay: string): Promise<SuccessRow[]> {
    const { results } = await this.db
      .prepare(
        `SELECT install_hash AS hash, day, kind, app_version AS version, count
         FROM telemetry_successes WHERE day >= ?
         ORDER BY day, install_hash, kind, app_version`,
      )
      .bind(fromDay)
      .all<SuccessRow>();
    return results;
  }
}
