import { describe, expect, it } from 'vitest';
import { pickSearchRoute } from '../src/downloads/searchRoute';

const base = {
  native: false,
  via: 'cloudflare' as const,
  kind: 'songs' as const,
  workerSearchMore: true,
  hub: true,
};

describe('pickSearchRoute', () => {
  it('searches on the phone when native', () => {
    expect(pickSearchRoute({ ...base, native: true })).toBe('phone');
  });
  it('uses the Hub when the send target is the Hub', () => {
    expect(pickSearchRoute({ ...base, via: 'hub' })).toBe('hub');
  });
  it('uses the Hub for songs and videos with an old Worker', () => {
    for (const kind of ['songs', 'videos'] as const) {
      expect(pickSearchRoute({ ...base, kind, workerSearchMore: false })).toBe('hub');
    }
  });
  it('keeps playlists on the Worker with an old Worker', () => {
    expect(pickSearchRoute({ ...base, kind: 'playlists', workerSearchMore: false })).toBe('worker');
  });
  it('uses the Worker when there is no Hub', () => {
    expect(pickSearchRoute({ ...base, workerSearchMore: false, hub: false })).toBe('worker');
  });
  it('uses the Worker when it is up to date', () => {
    expect(pickSearchRoute(base)).toBe('worker');
  });
});
