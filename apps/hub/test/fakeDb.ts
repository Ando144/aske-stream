interface ListRow {
  id: string;
  name: string;
  songs_json: string;
  delete_key_hash: string;
  created_at: number;
  expires_at: number;
}

interface ParcelRow {
  code: string;
  songs_json: string;
  sender_key_hash: string;
  created_at: number;
  expires_at: number;
  name: string;
  unavailable: number;
  source_json?: string;
  outdated_claim_at?: number;
}

/** Minimal in-memory D1 that understands only the statements the Hub routes use. */
export class FakeD1 {
  lists = new Map<string, ListRow>();
  parcels = new Map<string, ParcelRow>();
  limits = new Map<string, { window_start: number; count: number }>();

  prepare(sql: string) {
    return {
      bind: (...args: unknown[]) => ({
        first: async <T>() => this.first(sql, args) as T | null,
        run: async () => ({ meta: { changes: this.run(sql, args) } }),
      }),
    };
  }

  private first(sql: string, args: unknown[]): unknown {
    if (sql.includes('INSERT INTO rate_limits')) {
      const [key, windowStart] = args as [string, number];
      const row = this.limits.get(key);
      const next =
        row && row.window_start >= windowStart
          ? { window_start: windowStart, count: row.count + 1 }
          : { window_start: windowStart, count: 1 };
      this.limits.set(key, next);
      return { count: next.count };
    }
    if (sql.includes('SELECT * FROM shared_lists'))
      return this.lists.get(args[0] as string) ?? null;
    if (sql.includes('SELECT * FROM parcels')) return this.parcels.get(args[0] as string) ?? null;
    if (sql.includes('DELETE FROM parcels') && sql.includes('RETURNING')) {
      const [code, acceptsSpotify] = args as [string, number];
      const row = this.parcels.get(code);
      if (!row || (row.source_json && acceptsSpotify !== 1)) return null;
      this.parcels.delete(code);
      return row;
    }
    throw new Error(`Unsupported first(): ${sql}`);
  }

  private run(sql: string, args: unknown[]): number {
    if (sql.includes('INSERT INTO shared_lists')) {
      const [id, name, songs_json, delete_key_hash, created_at, expires_at] = args as [
        string,
        string,
        string,
        string,
        number,
        number,
      ];
      if (this.lists.has(id)) return 0;
      this.lists.set(id, { id, name, songs_json, delete_key_hash, created_at, expires_at });
      return 1;
    }
    if (sql.includes('DELETE FROM shared_lists'))
      return this.lists.delete(args[0] as string) ? 1 : 0;
    if (sql.includes('INSERT INTO parcels')) {
      const [code, songs_json, sender_key_hash, created_at, expires_at, name, unavailable, source] =
        args as [string, string, string, number, number, string, number, string | null];
      if (this.parcels.has(code)) return 0;
      this.parcels.set(code, {
        code,
        songs_json,
        sender_key_hash,
        created_at,
        expires_at,
        name,
        unavailable,
        ...(source === null ? {} : { source_json: source }),
      });
      return 1;
    }
    if (sql.includes('UPDATE parcels SET outdated_claim_at')) {
      const row = this.parcels.get(args[1] as string);
      if (!row) return 0;
      row.outdated_claim_at = args[0] as number;
      return 1;
    }
    if (sql.includes('DELETE FROM parcels')) return this.parcels.delete(args[0] as string) ? 1 : 0;
    throw new Error(`Unsupported run(): ${sql}`);
  }
}
