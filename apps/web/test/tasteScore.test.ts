import { describe, expect, it } from 'vitest';
import { artistKey, buildAffinity } from '../src/taste/score';
import type { TasteEvent } from '../src/taste/types';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = 1_000 * DAY;
const SONG = { title: 'Song', artist: 'Band' };
const OTHER = { title: 'Another', artist: 'Band' };

let n = 0;
function event(over: Partial<TasteEvent> = {}): TasteEvent {
  return {
    id: `e${++n}`,
    kind: 'listen',
    trackId: 't1',
    ...SONG,
    suggested: false,
    at: NOW,
    ratio: 1,
    ...over,
  };
}

const score = (events: TasteEvent[], song = SONG) => buildAffinity(events, NOW)(song);
const skip = (suggested: boolean) => event({ ratio: 0.1, suggested });

describe('artistKey', () => {
  it('keeps only the first artist, normalised', () => {
    expect(artistKey('Béndk, Someone')).toBe('bendk');
    expect(artistKey('Band feat. Guest')).toBe('band');
    expect(artistKey('Band ft. Guest')).toBe('band');
    expect(artistKey('BandVEVO')).toBe(artistKey('Band - Topic'));
    expect(artistKey('')).toBe('');
  });
});

describe('buildAffinity', () => {
  it('knows nothing about unknown songs', () => {
    expect(score([])).toBe(0);
    expect(score([event()], { title: 'Else', artist: 'Nobody' })).toBe(0);
  });

  it('barely moves an artist after one skipped suggestion, clearly after five', () => {
    const one = score([skip(true)], OTHER);
    expect(one).toBeLessThan(0);
    expect(one).toBeGreaterThan(-0.1);
    expect(score([skip(true), skip(true), skip(true), skip(true), skip(true)], OTHER)).toBeLessThan(
      -0.3,
    );
  });

  it('punishes skipping an own song less than skipping a suggestion', () => {
    expect(score([skip(false)])).toBeGreaterThan(score([skip(true)]));
    expect(score([skip(false)])).toBeLessThan(0);
  });

  it('values finishing over half a listen, repeating over once, and keeping most', () => {
    const half = score([event({ ratio: 0.5 })]);
    const once = score([event()]);
    const twice = score([event({ at: NOW - HOUR }), event()]);
    const apart = score([event({ at: NOW - 25 * HOUR }), event()]);
    expect(half).toBeGreaterThan(0);
    expect(once).toBeGreaterThan(half);
    expect(twice).toBeGreaterThan(apart);
    expect(apart).toBeGreaterThan(once);
    expect(score([event({ kind: 'keep' })])).toBeGreaterThan(once);
  });

  it('weighs today over a month ago, which still counts', () => {
    const today = score([event()]);
    const old = score([event({ at: NOW - 30 * DAY })]);
    expect(today).toBeGreaterThan(old);
    expect(old).toBeGreaterThan(0);
  });

  it('treats events from the future as from now', () => {
    expect(score([event({ at: NOW + 30 * DAY })])).toBe(score([event()]));
  });

  it('stays between -1 and 1', () => {
    const loved = Array.from({ length: 500 }, () => event({ kind: 'keep' }));
    expect(score(loved)).toBeGreaterThan(0.9);
    expect(score(loved)).toBeLessThanOrEqual(1);
  });

  it('ignores empty keys', () => {
    const blank = { title: '', artist: '' };
    expect(score([event(blank)], blank)).toBe(0);
  });
});
