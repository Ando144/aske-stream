/// <reference path="../../hub/test/node-sqlite.d.ts" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

type Param = null | number | string;

interface Result {
  results: unknown[];
  meta: { changes: number };
}

/** D1 binds numbers, strings and null: booleans become 0/1 and undefined becomes null. */
function toParam(value: unknown): Param {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value as Param;
}

class SqliteStatement {
  private params: Param[] = [];

  constructor(
    private readonly db: DatabaseSync,
    readonly sql: string,
  ) {}

  bind(...args: unknown[]): this {
    this.params = args.map(toParam);
    return this;
  }

  async first<T>(): Promise<T | null> {
    return (this.db.prepare(this.sql).get(...this.params) as T | undefined) ?? null;
  }

  async all<T>(): Promise<{ results: T[] }> {
    return { results: this.exec().results as T[] };
  }

  async run(): Promise<Result> {
    return this.exec();
  }

  /** Reads give back their rows and writes the number of rows changed. */
  exec(): Result {
    const statement = this.db.prepare(this.sql);
    if (/^\s*SELECT\b/i.test(this.sql)) {
      return { results: statement.all(...this.params), meta: { changes: 0 } };
    }
    return { results: [], meta: { changes: Number(statement.run(...this.params).changes) } };
  }
}

/** The part of D1Database that the API libraries use, backed by a real SQLite in memory. */
export class SqliteD1 {
  constructor(private readonly db: DatabaseSync) {}

  prepare(sql: string): SqliteStatement {
    return new SqliteStatement(this.db, sql);
  }

  /**
   * All statements succeed or none does, like a D1 batch. It runs without yielding, so two
   * concurrent batches never share the transaction.
   */
  async batch(statements: SqliteStatement[]): Promise<Result[]> {
    this.db.exec('BEGIN');
    try {
      const results = statements.map((statement) => statement.exec());
      this.db.exec('COMMIT');
      return results;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  /** Direct SQL for assertions about what is stored. */
  rows<T>(sql: string, ...params: unknown[]): T[] {
    return this.db.prepare(sql).all(...params.map(toParam)) as T[];
  }

  /** Runs a whole SQL script, such as a migration file. */
  script(sql: string): void {
    this.db.exec(sql);
  }
}

export const MIGRATIONS_DIR = join(import.meta.dirname, '..', 'migrations');

/** A fresh in-memory database with every API migration applied in order. */
export function createTestD1(): SqliteD1 {
  const db = new DatabaseSync(':memory:');
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of files) db.exec(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
  return new SqliteD1(db);
}
