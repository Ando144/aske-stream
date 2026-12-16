import { Hono } from 'hono';
import { describe, expect, it, vi } from 'vitest';
import { PAIRING_CODE_ALPHABET } from '@aske/shared/pairing';
import { cleanup } from '../src/cleanup';
import { HubHttpError } from '../src/lib/http';
import { parcelRoutes } from '../src/routes/parcels';
import { FakeD1 } from './fakeDb';
import { createTestD1 } from './sqliteD1';

const song = { videoId: 'dQw4w9WgXcQ', title: 't', artist: 'a' };
const other = { videoId: 'aaaaaaaaaaa', title: 'u', artist: 'b' };

const manySongs = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ ...song, videoId: `v${String(i).padStart(10, '0')}` }));

interface Created {
  code: string;
  senderKey: string;
  expiresAt: number;
  count: number;
}

function setup(db: FakeD1 = new FakeD1()) {
  const app = new Hono();
  app.route('/hub/v1/parcels', parcelRoutes);
  app.onError((err, c) =>
    err instanceof HubHttpError
      ? c.json({ error: err.code, message: err.message }, err.status)
      : c.json({ error: 'internal_error' }, 500),
  );
  const call = (path: string, init?: RequestInit) =>
    app.request(`/hub/v1/parcels${path}`, init, { DB: db });
  const create = (body: unknown) =>
    call('', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  const make = async (songs: unknown[] = [song]) =>
    (await (await create({ songs })).json()) as Created;
  const withKey = (method: string, key: string) => ({ method, headers: { 'X-Delete-Key': key } });
  return { db, call, create, make, withKey };
}

describe('create parcel', () => {
  it('returns code, key, expiry and the deduplicated count', async () => {
    const { create, db } = setup();
    const before = Date.now();
    const res = await create({ songs: [song, other, song] });
    expect(res.status).toBe(201);
    const created = (await res.json()) as Created;
    expect(created.code).toHaveLength(6);
    for (const char of created.code) expect(PAIRING_CODE_ALPHABET).toContain(char);
    expect(created.senderKey).toMatch(/^[0-9a-f]{32}$/);
    expect(created.count).toBe(2);
    expect(created.expiresAt).toBeGreaterThanOrEqual(before + 24 * 3600 * 1000);
    const row = db.parcels.get(created.code)!;
    expect(row.sender_key_hash).not.toBe(created.senderKey);
    expect(Object.keys(row).sort()).toEqual(
      [
        'code',
        'created_at',
        'expires_at',
        'name',
        'sender_key_hash',
        'songs_json',
        'unavailable',
      ].sort(),
    );
  });

  it('rejects empty, invalid and oversized parcels', async () => {
    const { create } = setup();
    expect((await create({ songs: [] })).status).toBe(400);
    expect((await create({ songs: [{ ...song, videoId: 'bad' }] })).status).toBe(400);
    expect((await create({ songs: manySongs(1001) })).status).toBe(413);
  });

  it('accepts 1000 songs', async () => {
    const { create } = setup();
    const res = await create({ songs: manySongs(1000) });
    expect(res.status).toBe(201);
    expect(((await res.json()) as Created).count).toBe(1000);
  });

  it('stores a clean name and the unavailable count, and claim returns them', async () => {
    const { create, call, db } = setup();
    const res = await create({ songs: [song], name: '  My\u0000 list  ', unavailable: 3 });
    const { code } = (await res.json()) as Created;
    expect(db.parcels.get(code)).toMatchObject({ name: 'My list', unavailable: 3 });
    const claimed = await call(`/${code}/claim`, { method: 'POST' });
    expect(await claimed.json()).toMatchObject({ name: 'My list', unavailable: 3 });
  });

  it('defaults to no name and no unavailable songs', async () => {
    const { make, call } = setup();
    const { code } = await make();
    const claimed = await call(`/${code}/claim`, { method: 'POST' });
    expect(await claimed.json()).toMatchObject({ name: '', unavailable: 0 });
  });

  it('rejects a bad unavailable count', async () => {
    const { create } = setup();
    expect((await create({ songs: [song], unavailable: -1 })).status).toBe(400);
    expect((await create({ songs: [song], unavailable: 100001 })).status).toBe(400);
  });
});

describe('claim parcel', () => {
  it('returns the songs once and then answers 404', async () => {
    const { call, make } = setup();
    const { code } = await make([song, other]);
    const first = await call(`/${code}/claim`, { method: 'POST' });
    expect(first.status).toBe(200);
    expect(((await first.json()) as { songs: unknown[] }).songs).toEqual([song, other]);
    expect((await call(`/${code}/claim`, { method: 'POST' })).status).toBe(404);
  });

  it('answers 410 for an expired parcel and removes it', async () => {
    const { call, make, db } = setup();
    const { code } = await make();
    db.parcels.get(code)!.expires_at = Date.now() - 1;
    expect((await call(`/${code}/claim`, { method: 'POST' })).status).toBe(410);
    expect(db.parcels.has(code)).toBe(false);
  });

  it('answers 404 for a badly formatted code', async () => {
    const { call } = setup();
    expect((await call('/nope/claim', { method: 'POST' })).status).toBe(404);
  });

  it('rate limits after 20 claims in 10 minutes', async () => {
    const { call } = setup();
    for (let i = 0; i < 20; i++) {
      expect((await call('/ABCDEF/claim', { method: 'POST' })).status).toBe(404);
    }
    const res = await call('/ABCDEF/claim', { method: 'POST' });
    expect(res.status).toBe(429);
    expect(((await res.json()) as { error: string }).error).toBe('rate_limited');
  });

  it('shares the claim limit with delete lookups', async () => {
    const { call } = setup();
    for (let i = 0; i < 20; i++) await call('/ABCDEF', { method: 'DELETE' });
    expect((await call('/ABCDEF', { method: 'DELETE' })).status).toBe(429);
    expect((await call('/ABCDEF/claim', { method: 'POST' })).status).toBe(429);
  });

  it('lets the sender poll the status far beyond 20 times without a 429', async () => {
    const { call } = setup();
    for (let i = 0; i < 30; i++) {
      expect((await call('/ABCDEF', { method: 'GET' })).status).not.toBe(429);
    }
    // Polling must not use up the claim budget.
    expect((await call('/ABCDEF/claim', { method: 'POST' })).status).toBe(404);
  });
});

describe('parcel status and cancel', () => {
  it('shows the status only with the right key', async () => {
    const { call, make, withKey } = setup();
    const { code, senderKey } = await make([song, other]);
    const ok = await call(`/${code}`, withKey('GET', senderKey));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ code, count: 2 });
    expect((await call(`/${code}`, withKey('GET', 'bad'))).status).toBe(404);
  });

  it('answers 404 once claimed and 410 once expired', async () => {
    const { call, make, withKey, db } = setup();
    const claimed = await make();
    await call(`/${claimed.code}/claim`, { method: 'POST' });
    expect((await call(`/${claimed.code}`, withKey('GET', claimed.senderKey))).status).toBe(404);

    const old = await make();
    db.parcels.get(old.code)!.expires_at = Date.now() - 1;
    expect((await call(`/${old.code}`, withKey('GET', old.senderKey))).status).toBe(410);
  });

  it('cancels only with the right key', async () => {
    const { call, make, withKey, db } = setup();
    const { code, senderKey } = await make();
    expect((await call(`/${code}`, withKey('DELETE', 'bad'))).status).toBe(403);
    expect(db.parcels.has(code)).toBe(true);
    expect((await call(`/${code}`, withKey('DELETE', senderKey))).status).toBe(204);
    expect((await call(`/${code}/claim`, { method: 'POST' })).status).toBe(404);
  });
});

describe('cleanup', () => {
  it('deletes expired parcels', async () => {
    const statements: { sql: string; args: unknown[] }[] = [];
    const DB = {
      prepare: (sql: string) => ({ bind: (...args: unknown[]) => ({ sql, args }) }),
      batch: async (list: { sql: string; args: unknown[] }[]) => {
        statements.push(...list);
        return [];
      },
    } as unknown as D1Database;
    await cleanup({ DB }, 1234);
    expect(statements).toContainEqual({
      sql: 'DELETE FROM parcels WHERE expires_at < ?',
      args: [1234],
    });
  });
});

const spotifyList = {
  name: 'Mi lista',
  tracks: [
    { title: 'Sure Song', artists: ['Band'], durationMs: 200000 },
    { title: 'Other Song', artists: ['Band', 'Other'], durationMs: 180000 },
  ],
};
const spotifyBody = (playlists: unknown[] = [spotifyList]) => ({ kind: 'spotify', playlists });
const playlistOf = (tracks: number) => ({
  name: 'Big',
  tracks: Array.from({ length: tracks }, (_, i) => ({
    title: `t${i}`,
    artists: [],
    durationMs: 0,
  })),
});

describe.each([
  ['FakeD1', () => new FakeD1()],
  ['SQLite with all migrations', () => createTestD1()],
])('spotify parcels (%s)', (_label, makeDb) => {
  const start = () => setup(makeDb() as unknown as FakeD1);
  const makeSpotify = async (create: ReturnType<typeof setup>['create']) =>
    (await (await create(spotifyBody())).json()) as Created;

  it('counts the tracks of every playlist', async () => {
    const { create, call, withKey } = start();
    const res = await create(spotifyBody([spotifyList, spotifyList]));
    expect(res.status).toBe(201);
    const { code, senderKey, count } = (await res.json()) as Created;
    expect(count).toBe(4);
    const status = await call(`/${code}`, withKey('GET', senderKey));
    expect(await status.json()).toEqual({ code, count: 4, expiresAt: expect.any(Number) });
  });

  it('refuses an old app without deleting, then delivers once to a new one', async () => {
    const { create, call, withKey } = start();
    const { code, senderKey } = await makeSpotify(create);

    const old = await call(`/${code}/claim`, { method: 'POST' });
    expect(old.status).toBe(426);
    expect(((await old.json()) as { error: string }).error).toBe('app_outdated');
    const status = await call(`/${code}`, withKey('GET', senderKey));
    expect(status.status).toBe(200);
    expect(await status.json()).toMatchObject({ count: 2, outdatedClaim: true });

    const ok = await call(`/${code}/claim?accept=spotify`, { method: 'POST' });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({
      songs: [],
      name: '',
      unavailable: 0,
      spotify: [spotifyList],
    });
    expect((await call(`/${code}`, withKey('GET', senderKey))).status).toBe(404);
  });

  it('serves a normal parcel the same with accept=spotify', async () => {
    const { make, call } = start();
    const { code } = await make([song]);
    const res = await call(`/${code}/claim?accept=spotify`, { method: 'POST' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ songs: [song], name: '', unavailable: 0 });
  });

  it('answers 410 for an expired spotify parcel, with or without accept', async () => {
    for (const query of ['', '?accept=spotify']) {
      const clock = vi.spyOn(Date, 'now').mockReturnValue(1000);
      try {
        const { create, call } = start();
        const { code } = await makeSpotify(create);
        clock.mockReturnValue(1000 + 25 * 3600 * 1000);
        expect((await call(`/${code}/claim${query}`, { method: 'POST' })).status).toBe(410);
        expect((await call(`/${code}/claim${query}`, { method: 'POST' })).status).toBe(404);
      } finally {
        clock.mockRestore();
      }
    }
  });

  it('rejects invalid playlists', async () => {
    const { create } = start();
    expect((await create(spotifyBody([]))).status).toBe(400);
    expect((await create(spotifyBody([spotifyList, { name: '', tracks: [] }]))).status).toBe(400);
    expect((await create(spotifyBody([playlistOf(1001)]))).status).toBe(400);
    expect((await create({ kind: 'spotify' })).status).toBe(400);
  });

  describe('unchecked songs', () => {
    const skippedKeys = ['tx:left out|band', `sp:${'a'.repeat(22)}`];
    const roundTrip = async (sent: unknown) => {
      const { create, call } = start();
      const res = await create(spotifyBody([{ ...spotifyList, skippedKeys: sent }]));
      expect(res.status).toBe(201);
      const { code } = (await res.json()) as Created;
      const claimed = await call(`/${code}/claim?accept=spotify`, { method: 'POST' });
      return ((await claimed.json()) as { spotify: unknown[] }).spotify;
    };

    it('delivers their keys with the playlist', async () => {
      expect(await roundTrip(skippedKeys)).toEqual([{ ...spotifyList, skippedKeys }]);
    });

    it.each([undefined, null, [], 'tx:a|b', { 0: 'tx:a|b' }])(
      'leaves the field out for %j',
      async (sent) => {
        expect(await roundTrip(sent)).toEqual([spotifyList]);
      },
    );

    it('drops keys that are malformed, too long or repeated', async () => {
      const bad = [7, null, '', 'nope', 'sp:short', `tx:${'x'.repeat(2000)}|band`];
      expect(await roundTrip([...bad, ...skippedKeys, skippedKeys[0]])).toEqual([
        { ...spotifyList, skippedKeys },
      ]);
    });

    it('caps how many keys are stored', async () => {
      const many = Array.from({ length: 1200 }, (_, i) => `tx:song ${i}|band`);
      expect(await roundTrip(many)).toEqual([{ ...spotifyList, skippedKeys: many.slice(0, 1000) }]);
    });
  });

  it('rejects too many playlists or tracks', async () => {
    const { create } = start();
    expect((await create(spotifyBody(Array(21).fill(spotifyList)))).status).toBe(413);
    expect((await create(spotifyBody(Array(6).fill(playlistOf(900))))).status).toBe(413);
  });
});

describe('migration 0008', () => {
  it('adds nullable columns and cleanup still deletes expired spotify parcels', async () => {
    const db = createTestD1();
    const { create } = setup(db as unknown as FakeD1);
    expect((await create(spotifyBody())).status).toBe(201);
    expect((await create({ songs: [song] })).status).toBe(201);
    expect(
      db.rows('SELECT source_json IS NULL AS plain, outdated_claim_at FROM parcels ORDER BY plain'),
    ).toEqual([
      { plain: 0, outdated_claim_at: null },
      { plain: 1, outdated_claim_at: null },
    ]);
    await cleanup({ DB: db as unknown as D1Database }, Date.now() + 25 * 3600 * 1000);
    expect(db.rows('SELECT code FROM parcels')).toEqual([]);
  });
});
