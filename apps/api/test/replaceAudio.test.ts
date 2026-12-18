/// <reference path="../../hub/test/node-sqlite.d.ts" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Hono } from 'hono';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppEnv } from '../src/env';
import { HttpError } from '../src/lib/http';
import { ingestRoutes } from '../src/routes/ingest';

type Param = null | number | string;

/** The part of D1Database that the route uses, backed by a real SQLite in memory. */
function createDb() {
  const sqlite = new DatabaseSync(':memory:');
  const dir = join(import.meta.dirname, '..', 'migrations');
  for (const file of readdirSync(dir).sort()) sqlite.exec(readFileSync(join(dir, file), 'utf8'));
  const prepare = (sql: string) => {
    let params: Param[] = [];
    const statement = {
      bind: (...args: Param[]) => {
        params = args;
        return statement;
      },
      exec: () => ({ results: sqlite.prepare(sql).all(...params) }),
      first: async () => sqlite.prepare(sql).all(...params)[0] ?? null,
    };
    return statement;
  };
  const batch = async (statements: ReturnType<typeof prepare>[]) => statements.map((s) => s.exec());
  return { sqlite, d1: { prepare, batch } as unknown as D1Database };
}

const app = new Hono<AppEnv>()
  .route('/', ingestRoutes)
  .onError((err, c) =>
    err instanceof HttpError ? c.json({ error: err.code }, err.status) : c.json({}, 500),
  );

function oggFile(size: number): File {
  const bytes = new Uint8Array(size);
  bytes.set([0x4f, 0x67, 0x67, 0x53]);
  return new File([bytes], 'a.ogg', { type: 'audio/ogg' });
}

describe('PUT /tracks/:id/audio', () => {
  const put = vi.fn(async () => undefined);
  const bucket = { put } as unknown as R2Bucket;
  let db: ReturnType<typeof createDb>;

  const version = () =>
    Number(
      (
        db.sqlite.prepare("SELECT value FROM meta WHERE key = 'library_version'").get() as {
          value: string;
        }
      ).value,
    );

  const send = (id: string, audio: File | null, env: object = {}) => {
    const form = new FormData();
    if (audio) form.append('audio', audio);
    return app.request(
      `/tracks/${id}/audio`,
      { method: 'PUT', body: form },
      { DB: db.d1, BUCKET: bucket, ...env },
    );
  };

  beforeEach(() => {
    db = createDb();
    put.mockClear();
    db.sqlite
      .prepare(
        `INSERT INTO tracks (id, title, duration_ms, size_bytes, audio_key, source, source_ref,
                             created_at, updated_at)
         VALUES ('t1', 'Song', 1, 100, 'key', 'youtube', 'v1', 1, 1)`,
      )
      .run();
  });

  it('replaces the audio keeping the id, and bumps the version', async () => {
    const before = version();
    const res = await send('t1', oggFile(500));
    expect(res.status).toBe(200);
    const track = (await res.json()) as { id: string; sizeBytes: number };
    expect(track).toMatchObject({ id: 't1', sizeBytes: 500 });
    expect(put).toHaveBeenCalledWith('tracks/t1/audio.opus', expect.anything(), expect.anything());
    expect(version()).toBe(before + 1);
  });

  it('answers 404 when the song does not exist', async () => {
    expect((await send('nope', oggFile(500))).status).toBe(404);
    expect(put).not.toHaveBeenCalled();
  });

  it('answers 415 when the audio is not Opus', async () => {
    const res = await send('t1', new File([new Uint8Array(500)], 'a.mp3'));
    expect(res.status).toBe(415);
    expect(put).not.toHaveBeenCalled();
  });

  it('answers 400 without audio', async () => {
    expect((await send('t1', null)).status).toBe(400);
  });

  it('answers 507 when the new audio does not fit', async () => {
    const res = await send('t1', oggFile(2000), { STORAGE_LIMIT_GB: '0.000001' });
    expect(res.status).toBe(507);
    expect(put).not.toHaveBeenCalled();
  });

  it('counts the old size as freed', async () => {
    const res = await send('t1', oggFile(900), { STORAGE_LIMIT_GB: '0.000001' });
    expect(res.status).toBe(200);
  });
});
