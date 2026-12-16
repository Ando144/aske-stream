import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildLibraryIndex } from '@aske/shared/spotify/library';
import type { SourceTrack, TrackOutcome } from '@aske/shared/spotify/types';
import type { SearchResult } from '@aske/shared/youtube';
import { searchOnPhone } from '../src/native/downloader';
import { libraryIndexNow, phoneSearch, runMatching } from '../src/spotify/runner';
import { useLibrary } from '../src/stores/library';

vi.mock('../src/native/downloader', () => ({ searchOnPhone: vi.fn() }));
vi.mock('../src/stores/library', () => ({ useLibrary: { getState: vi.fn() } }));

const track = (title: string): SourceTrack => ({ title, artists: ['Band'], durationMs: 200_000 });
const video = (title: string): SearchResult => ({
  kind: 'video',
  id: 'dQw4w9WgXcQ',
  title,
  author: 'Band',
  duration: 200,
  thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
  url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
});
const empty = buildLibraryIndex([]);

async function run(
  tracks: SourceTrack[],
  search: (q: string) => Promise<SearchResult[]>,
  opts: { done?: (TrackOutcome | null)[]; signal?: AbortSignal; library?: typeof empty } = {},
) {
  const out = new Map<number, TrackOutcome>();
  await runMatching(
    tracks,
    opts.done ?? tracks.map(() => null),
    { search, library: opts.library ?? empty },
    { signal: opts.signal, onOutcome: (i, o) => void out.set(i, o) },
  );
  return out;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('runMatching', () => {
  it('never runs more than 3 searches at once', async () => {
    let active = 0;
    let max = 0;
    const tracks = Array.from({ length: 12 }, (_, i) => track(`Song ${i}`));
    const out = await run(tracks, async () => {
      max = Math.max(max, ++active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
      return [];
    });
    expect(max).toBe(3);
    expect(out.size).toBe(12);
  });

  it('reuses the library without searching', async () => {
    const search = vi.fn();
    const library = buildLibraryIndex([
      { id: 't1', title: 'Mine', artist: 'Band', durationMs: 200_000 },
    ]);
    const out = await run([track('Mine')], search, { library });
    expect(out.get(0)).toEqual({ kind: 'library', trackId: 't1' });
    expect(search).not.toHaveBeenCalled();
  });

  it('turns the verdict into an outcome', async () => {
    const out = await run([track('Sure Song')], async () => [video('Sure Song')]);
    expect(out.get(0)).toMatchObject({ kind: 'sure', pick: { videoId: 'dQw4w9WgXcQ' } });
    expect((await run([track('Sure Song')], async () => [])).get(0)).toEqual({ kind: 'missing' });
  });

  it('retries once', async () => {
    const search = vi.fn().mockRejectedValueOnce(new Error('flaky')).mockResolvedValue([]);
    const out = await run([track('A')], search);
    expect(search).toHaveBeenCalledTimes(2);
    expect(out.get(0)).toEqual({ kind: 'missing' });
  });

  it('marks the track as failed after two errors and goes on', async () => {
    const search = vi.fn(async (q: string) => {
      if (q.includes('Broken')) throw new Error('down');
      return [];
    });
    const out = await run([track('Broken'), track('Fine')], search);
    expect(out.get(0)).toEqual({ kind: 'missing', failed: true });
    expect(out.get(1)).toEqual({ kind: 'missing' });
    expect(search).toHaveBeenCalledTimes(3);
  });

  it('skips indexes already done', async () => {
    const search = vi.fn().mockResolvedValue([]);
    const out = await run([track('A'), track('B')], search, { done: [{ kind: 'missing' }, null] });
    expect([...out.keys()]).toEqual([1]);
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('stops on abort and resolves without throwing', async () => {
    const controller = new AbortController();
    const search = vi.fn(async () => {
      controller.abort();
      throw new Error('interrupted');
    });
    const tracks = Array.from({ length: 10 }, (_, i) => track(`Song ${i}`));
    const out = await run(tracks, search, { signal: controller.signal });
    expect(search).toHaveBeenCalledTimes(1);
    expect(out.size).toBe(0);
  });
});

describe('phoneSearch', () => {
  it('searches songs and keeps only videos', async () => {
    vi.mocked(searchOnPhone).mockResolvedValue({
      results: [video('A'), { ...video('B'), kind: 'playlist' }],
      continuation: null,
    });
    expect(await phoneSearch('eu')('band a')).toEqual([video('A')]);
    expect(searchOnPhone).toHaveBeenCalledWith('band a', 'songs', 'eu');
  });
});

describe('libraryIndexNow', () => {
  it('indexes only music', () => {
    const t = { title: 'X', artist: 'Band', durationMs: 1 };
    vi.mocked(useLibrary.getState).mockReturnValue({
      tracks: { a: { ...t, id: 'a', kind: 'music' }, b: { ...t, id: 'b', kind: 'podcast' } },
    } as unknown as ReturnType<typeof useLibrary.getState>);
    expect(libraryIndexNow().size).toBe(1);
  });
});
