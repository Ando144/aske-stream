import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Library } from '@aske/shared';
import app from '../src/index';
import { createTestD1, type SqliteD1 } from './sqliteD1';

const KEY = 'test-access-key-0123456789abcdef';

let db: SqliteD1;

beforeEach(() => {
  db = createTestD1();
});

function load(etag?: string) {
  const headers: Record<string, string> = { authorization: `Bearer ${KEY}` };
  if (etag) headers['if-none-match'] = etag;
  return app.request(
    '/api/library',
    { headers },
    { DB: db as unknown as D1Database, ACCESS_KEY: KEY },
  );
}

const addPlaylist = () =>
  db.script(`INSERT INTO playlists (id, name, created_at, updated_at) VALUES ('p1', 'Mine', 1, 1);
    UPDATE meta SET value = '2' WHERE key = 'library_version';`);

describe('GET /api/library', () => {
  it('sends the whole library with its version', async () => {
    addPlaylist();
    const res = await load();
    expect(res.status).toBe(200);
    expect(res.headers.get('etag')).toBe('"v2"');
    expect(res.headers.get('cache-control')).toBe('no-cache');
    const library = (await res.json()) as Library;
    expect(library.version).toBe(2);
    expect(library.playlists.map((p) => p.id)).toEqual(['p1']);
  });

  it('answers 304 without reading the songs when nothing changed', async () => {
    const etag = (await load()).headers.get('etag')!;
    const batch = vi.spyOn(db, 'batch');
    const res = await load(etag);
    expect(res.status).toBe(304);
    expect(res.headers.get('etag')).toBe(etag);
    expect(res.headers.get('cache-control')).toBe('no-cache');
    expect(await res.text()).toBe('');
    expect(batch).not.toHaveBeenCalled();
  });

  it('sends the library again after a change', async () => {
    const old = (await load()).headers.get('etag')!;
    addPlaylist();
    const res = await load(old);
    expect(res.status).toBe(200);
    expect(res.headers.get('etag')).toBe('"v2"');
    expect(((await res.json()) as Library).playlists).toHaveLength(1);
  });
});
