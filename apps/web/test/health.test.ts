import { describe, expect, it } from 'vitest';
import type { LocalTrack } from '../src/storage/types';
import {
  HEALTH_BATCH,
  HEALTH_EVERY_MS,
  INITIAL_HEALTH,
  applyResults,
  checkableIds,
  isRoundDue,
  pickBatch,
  splitBroken,
} from '../src/downloads/health';

const track = (id: string, extra: Partial<LocalTrack> = {}): LocalTrack =>
  ({ id, source: null, sourceRef: null, locations: {}, mime: 'audio/ogg', ...extra }) as LocalTrack;

describe('isRoundDue', () => {
  const ctx = { visible: true, onWifi: true as boolean | undefined };
  it('needs a visible app and confirmed wifi', () => {
    const now = HEALTH_EVERY_MS + 1;
    expect(isRoundDue(INITIAL_HEALTH, now, ctx)).toBe(true);
    expect(isRoundDue(INITIAL_HEALTH, now, { ...ctx, visible: false })).toBe(false);
    expect(isRoundDue(INITIAL_HEALTH, now, { ...ctx, onWifi: false })).toBe(false);
    expect(isRoundDue(INITIAL_HEALTH, now, { ...ctx, onWifi: undefined })).toBe(false);
  });
  it('waits a week after a finished round, but resumes a half round', () => {
    const done = { ...INITIAL_HEALTH, lastRoundAt: 1000 };
    expect(isRoundDue(done, 1000 + HEALTH_EVERY_MS - 1, ctx)).toBe(false);
    expect(isRoundDue(done, 1000 + HEALTH_EVERY_MS, ctx)).toBe(true);
    expect(isRoundDue({ ...done, cursor: 3 }, 2000, ctx)).toBe(true);
  });
});

describe('checkableIds', () => {
  const tracks = [
    track('b', { locations: { device: true } }),
    track('a', { locations: { device: true, drive: 'x' } }),
    track('c', { locations: { cloudflare: 'c' } }),
  ];
  it('filters by home and sorts by id', () => {
    expect(checkableIds(tracks, 'device')).toEqual(['a', 'b']);
    expect(checkableIds(tracks, 'cloudflare')).toEqual(['c']);
    expect(checkableIds(tracks, 'drive')).toEqual(['a']);
  });
});

describe('pickBatch', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  it('puts suspects first, without repeats, then continues from the cursor', () => {
    const r = pickBatch(ids, { ...INITIAL_HEALTH, cursor: 1 }, ['d', 'zzz', 'd'], 3);
    expect(r.ids).toEqual(['d', 'b', 'c']);
    expect(r.nextCursor).toBe(3);
    expect(r.roundDone).toBe(false);
  });
  it('does not repeat a suspect found again by the cursor', () => {
    const r = pickBatch(ids, INITIAL_HEALTH, ['b'], 3);
    expect(r.ids).toEqual(['b', 'a', 'c']);
    expect(r.nextCursor).toBe(3);
  });
  it('ends the round at the end of the list', () => {
    const r = pickBatch(ids, { ...INITIAL_HEALTH, cursor: 3 }, [], HEALTH_BATCH);
    expect(r.ids).toEqual(['d', 'e']);
    expect(r.roundDone).toBe(true);
  });
});

describe('applyResults', () => {
  const s = { cursor: 2, lastRoundAt: 5, broken: ['a', 'b'] };
  it('adds broken, removes ok and leaves unknown', () => {
    const r = applyResults(
      s,
      { a: 'ok', b: 'unknown', c: 'broken', d: 'broken' },
      { nextCursor: 4, roundDone: false, now: 9 },
    );
    expect(r.broken).toEqual(['b', 'c', 'd']);
    expect(r.cursor).toBe(4);
    expect(r.lastRoundAt).toBe(5);
  });
  it('does not repeat a broken id and closes the round', () => {
    const r = applyResults(s, { a: 'broken' }, { nextCursor: 7, roundDone: true, now: 9 });
    expect(r.broken).toEqual(['a', 'b']);
    expect(r.cursor).toBe(0);
    expect(r.lastRoundAt).toBe(9);
  });
});

describe('splitBroken', () => {
  it('separates YouTube songs from imported files and ignores unknown ids', () => {
    const tracks = [
      track('y', { source: 'youtube', sourceRef: 'vid' }),
      track('f', { source: 'upload' as never }),
      track('n', { source: 'youtube', sourceRef: null }),
    ];
    const r = splitBroken(tracks, ['y', 'f', 'n', 'gone']);
    expect(r.refetch.map((t) => t.id)).toEqual(['y']);
    expect(r.reimport.map((t) => t.id)).toEqual(['f', 'n']);
  });
});
