import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RelatedVideo } from '@aske/shared/youtubeRelated';
import type { LocalTrack } from '../src/storage/types';

const searchOnPhone = vi.fn();
const relatedOnPhone = vi.fn();
vi.mock('../src/native/downloader', () => ({ searchOnPhone, relatedOnPhone }));

const { youtubeCandidates } = await import('../src/similar/youtube');

const vid = (id: string): RelatedVideo => ({
  id,
  title: id,
  author: 'a',
  duration: 100,
  thumbnail: '',
});
const track = (id: string, over: Partial<LocalTrack> = {}) =>
  ({
    id,
    title: `t${id}`,
    artist: `ar${id}`,
    source: 'upload',
    sourceRef: null,
    ...over,
  }) as LocalTrack;

beforeEach(() => {
  searchOnPhone.mockReset();
  relatedOnPhone.mockReset();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => vi.useRealTimers());

describe('youtubeCandidates', () => {
  it('returns [] without calling YouTube when there are no seeds', async () => {
    expect(await youtubeCandidates([], 'es')).toEqual([]);
    expect(relatedOnPhone).not.toHaveBeenCalled();
  });

  it('uses the sourceRef of YouTube songs without searching', async () => {
    relatedOnPhone.mockResolvedValue([vid('x')]);
    await youtubeCandidates([track('1', { source: 'youtube', sourceRef: 'VID1' })], 'es');
    expect(searchOnPhone).not.toHaveBeenCalled();
    expect(relatedOnPhone).toHaveBeenCalledWith('VID1', 'es');
  });

  it('searches artist and title for songs that are not from YouTube', async () => {
    searchOnPhone.mockResolvedValue({
      results: [
        { kind: 'playlist', id: 'PL' },
        { kind: 'video', id: 'V9' },
      ],
    });
    relatedOnPhone.mockResolvedValue([vid('x')]);
    await youtubeCandidates([track('1')], 'en');
    expect(searchOnPhone).toHaveBeenCalledWith('ar1 t1', 'songs', 'en');
    expect(relatedOnPhone).toHaveBeenCalledWith('V9', 'en');
  });

  it('gives [] for a seed with no search result', async () => {
    searchOnPhone.mockResolvedValue({ results: [] });
    expect(await youtubeCandidates([track('1')], 'es')).toEqual([]);
    expect(relatedOnPhone).not.toHaveBeenCalled();
  });

  const yt = (n: number) => track(String(n), { source: 'youtube', sourceRef: `S${n}` });
  const lists = (bySeed: Record<string, string[]>) =>
    relatedOnPhone.mockImplementation(async (id: string) => (bySeed[id] ?? []).map(vid));
  const ids = (out: { id: string }[] | null) => out?.map((v) => v.id);

  it('uses 4 seeds by default, at most 3 requests at a time', async () => {
    let running = 0;
    let most = 0;
    relatedOnPhone.mockImplementation(async () => {
      most = Math.max(most, ++running);
      await Promise.resolve();
      running--;
      return [];
    });
    await youtubeCandidates([1, 2, 3, 4, 5].map(yt), 'es');
    expect(relatedOnPhone).toHaveBeenCalledTimes(4);
    expect(most).toBe(3);
  });

  it('respects maxSeeds', async () => {
    relatedOnPhone.mockResolvedValue([]);
    await youtubeCandidates([1, 2, 3, 4, 5, 6, 7, 8, 9].map(yt), 'es', { maxSeeds: 8 });
    expect(relatedOnPhone).toHaveBeenCalledTimes(8);
  });

  it('scores by seed weight and position, and adds up repeated videos', async () => {
    lists({ S1: ['a', 'b'], S2: ['c', 'b'] });
    const out = await youtubeCandidates([yt(1), yt(2)], 'es');
    expect(ids(out)).toEqual(['b', 'a', 'c']);
    expect(out?.map((v) => v.relation)).toEqual([10 / 11 + (0.5 * 10) / 11, 1, 0.5]);
  });

  it('ranks a video of two seeds above one equally high in a secondary seed', async () => {
    lists({ S1: ['x'], S2: ['both'], S3: ['both'], S4: ['single'] });
    const out = await youtubeCandidates([1, 2, 3, 4].map(yt), 'es');
    expect(ids(out)).toEqual(['x', 'both', 'single']);
  });

  it('counts a video once per seed', async () => {
    lists({ S1: ['a', 'a'] });
    const out = await youtubeCandidates([yt(1)], 'es');
    expect(out?.map((v) => v.relation)).toEqual([1]);
  });

  it('weighs all seeds the same with equalWeight, breaking ties by appearance', async () => {
    lists({ S1: ['a1', 'a2'], S2: ['b1'] });
    const out = await youtubeCandidates([yt(1), yt(2)], 'es', { equalWeight: true });
    expect(ids(out)).toEqual(['a1', 'b1', 'a2']);
    expect(out?.map((v) => v.relation)).toEqual([1, 1, 10 / 11]);
  });

  it('returns null when every call fails (offline)', async () => {
    relatedOnPhone.mockRejectedValue(new Error('network'));
    const seeds = [1, 2].map((n) => track(String(n), { source: 'youtube', sourceRef: `S${n}` }));
    expect(await youtubeCandidates(seeds, 'es')).toBeNull();
  });

  it('keeps the results of the seeds that worked when others fail', async () => {
    relatedOnPhone.mockImplementation(async (id: string) => {
      if (id === 'S1') throw new Error('boom');
      return [vid('ok')];
    });
    const seeds = [1, 2].map((n) => track(String(n), { source: 'youtube', sourceRef: `S${n}` }));
    expect((await youtubeCandidates(seeds, 'es'))?.map((v) => v.id)).toEqual(['ok']);
  });

  it('treats a related call that hangs for over 15 s as a failure', async () => {
    vi.useFakeTimers();
    relatedOnPhone.mockReturnValue(new Promise(() => undefined));
    const p = youtubeCandidates([track('1', { source: 'youtube', sourceRef: 'S1' })], 'es');
    await vi.advanceTimersByTimeAsync(15_001);
    expect(await p).toBeNull();
  });

  it('returns [] when YouTube answers but has nothing', async () => {
    relatedOnPhone.mockResolvedValue([]);
    expect(
      await youtubeCandidates([track('1', { source: 'youtube', sourceRef: 'S1' })], 'es'),
    ).toEqual([]);
  });
});
