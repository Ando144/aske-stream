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

  it('only uses the first 3 seeds and mixes their results by turns', async () => {
    const yt = (n: number) => track(String(n), { source: 'youtube', sourceRef: `S${n}` });
    relatedOnPhone.mockImplementation(async (id: string) =>
      id === 'S1' ? [vid('a1'), vid('a2')] : id === 'S2' ? [vid('b1')] : [vid('c1'), vid('c2')],
    );
    const out = await youtubeCandidates([yt(1), yt(2), yt(3), yt(4)], 'es');
    expect(relatedOnPhone).toHaveBeenCalledTimes(3);
    expect(out?.map((v) => v.id)).toEqual(['a1', 'b1', 'c1', 'a2', 'c2']);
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
