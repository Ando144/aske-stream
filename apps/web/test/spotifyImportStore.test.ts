import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SourcePlaylist, SourceTrack, TrackOutcome } from '@aske/shared/spotify/types';
import type { ImportJob } from '../src/stores/spotifyImport';

interface FakePlaylist {
  id: string;
  name: string;
  trackIds: string[];
}
type RunOpts = { signal?: AbortSignal; onOutcome(i: number, o: TrackOutcome): void };
type Run = (
  tracks: readonly SourceTrack[],
  done: readonly (TrackOutcome | null)[],
  deps: unknown,
  opts: RunOpts,
) => Promise<void>;

const kv = new Map<string, unknown>();
const runMatching = vi.fn<Run>();
const enqueue = vi.fn(async (items: unknown[], _opts: unknown) => items.length);
const readSpotifyLink = vi.fn();
const resolvePlaylist = vi.fn();
const addToPlaylist = vi.fn();
const library = {
  loaded: true,
  loading: false,
  tracks: {} as Record<string, unknown>,
  playlists: [] as FakePlaylist[],
  load: vi.fn(async () => undefined),
  addToPlaylist,
};

vi.mock('../src/native/platform', () => ({ isNative: true }));
vi.mock('../src/offline/db', () => ({
  kvGet: async (key: string) => structuredClone(kv.get(key)),
  kvSet: async (key: string, value: unknown) => void kv.set(key, structuredClone(value)),
}));
vi.mock('../src/spotify/runner', () => ({
  runMatching,
  phoneSearch: () => async () => [],
  libraryIndexNow: () => ({ size: 0 }),
}));
vi.mock('../src/spotify/source', () => ({ readSpotifyLink }));
vi.mock('../src/downloads/imports', () => ({ resolvePlaylist }));
vi.mock('../src/stores/downloads', () => ({ useDownloads: { getState: () => ({ enqueue }) } }));
vi.mock('../src/stores/library', () => ({
  useLibrary: { getState: () => library, subscribe: () => () => undefined },
}));
vi.mock('../src/stores/setup', () => ({
  useSetup: { getState: () => ({ config: { home: 'device' } }) },
}));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));
vi.mock('../src/i18n', () => ({
  t: (key: string) => key,
  useI18n: { getState: () => ({ language: 'es' }) },
}));

const track = (title: string): SourceTrack => ({ title, artists: ['Band'], durationMs: 1000 });
const list = (name: string, titles: string[], sourceUrl?: string): SourcePlaylist => ({
  name,
  tracks: titles.map(track),
  ...(sourceUrl ? { sourceUrl } : {}),
});
const read = (playlist: SourcePlaylist) => ({ playlist, maybeTruncated: false });
const pick = (id: string) => ({ videoId: id, title: id, author: 'Band', thumbnail: '', score: 1 });
const sure = (id: string): TrackOutcome => ({ kind: 'sure', pick: pick(id) });
const doubtful = (...ids: string[]): TrackOutcome => ({
  kind: 'doubtful',
  candidates: ids.map(pick),
});

/** The runner answers every pending song with `answer(track)`. */
function answerWith(answer: (t: SourceTrack) => TrackOutcome) {
  runMatching.mockImplementation(async (tracks, done, _deps, opts) => {
    tracks.forEach((t, i) => {
      if (!done[i]) opts.onOutcome(i, answer(t));
    });
  });
}

const URL = 'https://open.spotify.com/playlist/0123456789abcdefghijkl';
const ORIGINS = 'spotify-origins-v1';
const JOBS = 'spotify-import-v1';
let store: typeof import('../src/stores/spotifyImport').useSpotifyImport;

const state = () => store.getState();
const settled = (statuses: string[]) =>
  vi.waitFor(() => expect(state().jobs.map((j) => j.status)).toEqual(statuses));
const videosOf = (call: number) =>
  (enqueue.mock.calls[call]![0] as { videoId: string }[]).map((v) => v.videoId);

function savedJob(patch: Partial<ImportJob>, titles: string[]): ImportJob {
  return {
    id: 'j1',
    source: list('Saved', titles),
    maybeTruncated: false,
    refreshOf: null,
    status: 'searching',
    outcomes: titles.map(() => null),
    playlistId: null,
    summary: null,
    ...patch,
  };
}

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  kv.clear();
  library.tracks = {};
  library.playlists = [];
  resolvePlaylist.mockImplementation(async (name: string) => {
    const id = `pl${library.playlists.length + 1}`;
    library.playlists.push({ id, name, trackIds: [] });
    return id;
  });
  addToPlaylist.mockImplementation(async (id: string, ids: string[]) => {
    const pl = library.playlists.find((p) => p.id === id)!;
    pl.trackIds = [...new Set([...pl.trackIds, ...ids])];
  });
  answerWith((t) => sure(t.title));
  ({ useSpotifyImport: store } = await import('../src/stores/spotifyImport'));
});

describe('spotify import store', () => {
  it('runs two playlists in order, one search at a time', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    runMatching.mockImplementation(async (tracks, _done, _deps, opts) => {
      if (tracks[0]!.title === 'a') await gate;
      opts.onOutcome(0, sure(tracks[0]!.title));
    });
    await state().add([read(list('One', ['a'])), read(list('Two', ['b']))]);
    await settled(['searching', 'waiting']);
    release();
    await settled(['done', 'done']);
    expect(library.playlists.map((p) => p.name)).toEqual(['One', 'Two']);
    expect([videosOf(0), videosOf(1)]).toEqual([['a'], ['b']]);
  });

  it('finishes by itself without doubtful songs', async () => {
    await state().add([read(list('One', ['a', 'b'], URL))]);
    await settled(['done']);
    expect(enqueue).toHaveBeenCalledWith(expect.any(Array), { playlistId: 'pl1', quiet: true });
    expect(state().jobs[0]!.summary).toMatchObject({ queued: 2, overflow: 0, missing: [] });
    expect(state().originIds).toEqual(['pl1']);
  });

  it('waits in review when there are doubtful songs', async () => {
    answerWith(() => doubtful('x'));
    await state().add([read(list('One', ['a']))]);
    await settled(['review']);
    expect(enqueue).not.toHaveBeenCalled();
    expect(resolvePlaylist).not.toHaveBeenCalled();
  });

  it('queues the chosen songs and not the skipped or unanswered ones', async () => {
    answerWith((t) => doubtful(`${t.title}1`, `${t.title}2`));
    await state().add([read(list('One', ['a', 'b', 'c']))]);
    await settled(['review']);
    const { id } = state().jobs[0]!;
    state().choose(id, 0, 'a2');
    state().choose(id, 1, null);
    await state().confirmReview(id);
    expect(videosOf(0)).toEqual(['a2']);
    expect(state().jobs[0]).toMatchObject({ status: 'done', summary: { queued: 1, skipped: 2 } });
    const origins = kv.get(ORIGINS) as Record<string, { handledKeys: string[] }>;
    expect(origins.pl1!.handledKeys).toEqual(['tx:a|band', 'tx:b|band']);
  });

  it('ignores a choice that is not among the candidates', async () => {
    answerWith(() => doubtful('x'));
    await state().add([read(list('One', ['a']))]);
    await settled(['review']);
    state().choose(state().jobs[0]!.id, 0, 'other');
    expect(state().jobs[0]!.outcomes[0]).toEqual(doubtful('x'));
  });

  it('adds own files with addToPlaylist and reused YouTube songs through enqueue', async () => {
    library.tracks = {
      own: { id: 'own', source: 'upload', locations: { device: true } },
      yt: {
        id: 'yt',
        source: 'youtube',
        sourceRef: 'vid',
        title: 'b',
        artist: 'Band',
        locations: {},
      },
    };
    answerWith((t) => ({ kind: 'library', trackId: t.title === 'a' ? 'own' : 'yt' }));
    await state().add([read(list('One', ['a', 'b']))]);
    await settled(['done']);
    expect(addToPlaylist).toHaveBeenCalledWith('pl1', ['own'], true);
    expect(videosOf(0)).toEqual(['vid']);
    expect(state().jobs[0]!.summary).toMatchObject({ fromLibrary: 2, queued: 0 });
  });

  it('fails the job, without saving an origin, when own files cannot be added', async () => {
    library.tracks = { own: { id: 'own', source: 'upload', locations: { device: true } } };
    answerWith(() => ({ kind: 'library', trackId: 'own' }));
    addToPlaylist.mockImplementation(async () => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await state().add([read(list('One', ['a']))]);
    await settled(['failed']);
    expect(kv.has(ORIGINS)).toBe(false);
  });

  it('cuts at 1000 songs and moves the rest to a new part', async () => {
    library.playlists = [
      { id: 'full', name: 'F', trackIds: Array.from({ length: 998 }, (_, i) => `t${i}`) },
    ];
    kv.set(ORIGINS, {
      full: { playlistId: 'full', sourceUrl: URL, sourceName: 'F', handledKeys: [], updatedAt: 0 },
    });
    await state().add([read(list('F', ['a', 'b', 'c', 'd', 'e'], URL))], { refreshOf: 'full' });
    await settled(['done']);
    expect(videosOf(0)).toEqual(['a', 'b']);
    expect(videosOf(1)).toEqual(['c', 'd', 'e']);
    expect(state().jobs[0]!.summary).toMatchObject({ queued: 5, overflow: 0 });
    const origins = kv.get(ORIGINS) as Record<string, { handledKeys: string[] }>;
    expect(origins.full!.handledKeys).toEqual(['tx:a|band', 'tx:b|band']);
    expect(origins.pl2!.handledKeys).toEqual(['tx:c|band', 'tx:d|band', 'tx:e|band']);
  });

  it('cancel aborts the search, removes the job and lets the next one run', async () => {
    let signal: AbortSignal | undefined;
    runMatching.mockImplementationOnce(
      (_tracks, _done, _deps, opts) =>
        new Promise<void>((resolve) => {
          signal = opts.signal;
          opts.signal!.addEventListener('abort', () => resolve());
        }),
    );
    await state().add([read(list('One', ['a'])), read(list('Two', ['b']))]);
    await vi.waitFor(() => expect(signal).toBeDefined());
    state().cancel(state().jobs[0]!.id);
    expect(signal!.aborted).toBe(true);
    await settled(['done']);
    expect(library.playlists.map((p) => p.name)).toEqual(['Two']);
  });

  it('dismiss removes only jobs that are over', async () => {
    answerWith(() => doubtful('x'));
    await state().add([read(list('One', ['a']))]);
    await settled(['review']);
    const { id } = state().jobs[0]!;
    state().dismiss(id);
    expect(state().jobs).toHaveLength(1);
    await state().confirmReview(id);
    state().dismiss(id);
    expect(state().jobs).toEqual([]);
  });
});

describe('searching again', () => {
  const failed: TrackOutcome = { kind: 'missing', failed: true };
  const offlineFor = (title: string) =>
    answerWith((t) => (t.title === title ? failed : sure(t.title)));

  it('retries only the failed searches, into the same playlist', async () => {
    offlineFor('b');
    await state().add([read(list('One', ['a', 'b']))]);
    await settled(['done']);
    expect(state().jobs[0]!.summary).toMatchObject({ queued: 1, failed: [0] });
    const searched: string[] = [];
    answerWith((t) => {
      searched.push(t.title);
      return sure(t.title);
    });
    state().retrySearch(state().jobs[0]!.id);
    await settled(['done']);
    expect(searched).toEqual(['b']);
    expect(resolvePlaylist).toHaveBeenCalledTimes(1);
    expect(enqueue).toHaveBeenLastCalledWith(expect.any(Array), { playlistId: 'pl1', quiet: true });
    expect(state().jobs[0]!.summary).toMatchObject({ queued: 2, missing: [], failed: [] });
  });

  it('creates the playlist if it was never created', async () => {
    const outcomes = [failed];
    kv.set(JOBS, { jobs: [savedJob({ status: 'failed', outcomes }, ['a'])] });
    await state().resume();
    state().retrySearch('j1');
    await settled(['done']);
    expect(library.playlists.map((p) => p.name)).toEqual(['Saved']);
    expect(videosOf(0)).toEqual(['a']);
  });

  it('does nothing without failed searches', async () => {
    answerWith(() => ({ kind: 'missing' }));
    await state().add([read(list('One', ['a']))]);
    await settled(['done']);
    state().retrySearch(state().jobs[0]!.id);
    expect(state().jobs[0]!.status).toBe('done');
    expect(runMatching).toHaveBeenCalledTimes(1);
  });
});

describe('resume', () => {
  it('searches only the songs that had no answer yet', async () => {
    const titles = Array.from({ length: 80 }, (_, i) => `s${i}`);
    const outcomes = titles.map((title, i) => (i < 40 ? sure(title) : null));
    kv.set(JOBS, { jobs: [savedJob({ outcomes }, titles)] });
    const searched: string[] = [];
    answerWith((t) => {
      searched.push(t.title);
      return sure(t.title);
    });
    await state().resume();
    await settled(['done']);
    expect(searched).toEqual(titles.slice(40));
    expect(videosOf(0)).toEqual(titles);
  });

  it('repeats a saving job without creating another playlist', async () => {
    library.playlists = [{ id: 'kept', name: 'Saved', trackIds: [] }];
    const saving = savedJob({ status: 'saving', playlistId: 'kept', outcomes: [sure('a')] }, ['a']);
    kv.set(JOBS, { jobs: [saving] });
    await state().resume();
    await settled(['done']);
    expect(resolvePlaylist).not.toHaveBeenCalled();
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(library.playlists).toHaveLength(1);
  });

  it('persists the playlist id before queueing', async () => {
    let storedId: string | null = null;
    enqueue.mockImplementationOnce(async () => {
      storedId = (kv.get(JOBS) as { jobs: ImportJob[] }).jobs[0]!.playlistId;
      return 1;
    });
    await state().add([read(list('One', ['a']))]);
    await settled(['done']);
    expect(storedId).toBe('pl1');
  });

  it('leaves a review waiting and reads storage once', async () => {
    kv.set(JOBS, { jobs: [savedJob({ status: 'review', outcomes: [doubtful('x')] }, ['a'])] });
    await state().resume();
    kv.set(JOBS, { jobs: [] });
    await state().resume();
    expect(state().jobs.map((j) => j.status)).toEqual(['review']);
    expect(runMatching).not.toHaveBeenCalled();
  });
});

describe('bring the new ones', () => {
  const origin = (sourceUrl: string | null) => ({
    mine: {
      playlistId: 'mine',
      sourceUrl,
      sourceName: 'Mine',
      handledKeys: ['tx:a|band'],
      updatedAt: 0,
    },
  });

  beforeEach(() => {
    library.playlists = [{ id: 'mine', name: 'Mine', trackIds: [] }];
  });

  it('with a link, imports only the new songs into the same playlist', async () => {
    kv.set(ORIGINS, origin(URL));
    readSpotifyLink.mockResolvedValue({
      ok: true,
      playlists: [read(list('Mine', ['a', 'b'], URL))],
    });
    await expect(state().refreshPlaylist('mine')).resolves.toBe('started');
    await settled(['done']);
    expect(readSpotifyLink).toHaveBeenCalledWith(URL);
    expect(videosOf(0)).toEqual(['b']);
    expect(resolvePlaylist).not.toHaveBeenCalled();
  });

  it('without a link, asks for a file', async () => {
    kv.set(ORIGINS, origin(null));
    await expect(state().refreshPlaylist('mine')).resolves.toBe('needs_file');
    expect(state().refreshTarget).toBe('mine');
  });

  it('asks for a file when the link can no longer be read', async () => {
    kv.set(ORIGINS, origin(URL));
    readSpotifyLink.mockResolvedValue({ ok: false, error: 'private_or_missing' });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await expect(state().refreshPlaylist('mine')).resolves.toBe('needs_file');
  });

  it('says when there is nothing new', async () => {
    kv.set(ORIGINS, origin(URL));
    readSpotifyLink.mockResolvedValue({ ok: true, playlists: [read(list('Mine', ['a'], URL))] });
    await expect(state().refreshPlaylist('mine')).resolves.toBe('nothing_new');
    expect(state().jobs).toEqual([]);
  });

  it('is unknown without an origin', async () => {
    await expect(state().refreshPlaylist('mine')).resolves.toBe('unknown');
  });

  it('forgets the origin of a deleted playlist and imports into a new one', async () => {
    kv.set(ORIGINS, origin(URL));
    library.playlists = [];
    await state().add([read(list('Mine', ['a', 'b'], URL))], { refreshOf: 'mine' });
    await settled(['done']);
    expect(videosOf(0)).toEqual(['a', 'b']);
    expect(state().originIds).toEqual(['pl1']);
  });

  it('sends what does not fit the refreshed playlist to a new part', async () => {
    library.playlists = [
      { id: 'mine', name: 'Mine', trackIds: Array.from({ length: 990 }, (_, i) => `t${i}`) },
    ];
    kv.set(ORIGINS, origin(URL));
    const titles = Array.from({ length: 30 }, (_, i) => `n${i}`);
    await state().add([read(list('Mine', ['a', ...titles], URL))], { refreshOf: 'mine' });
    await settled(['done']);
    expect(videosOf(0)).toHaveLength(10);
    expect(videosOf(1)).toHaveLength(20);
    expect(enqueue).toHaveBeenLastCalledWith(expect.any(Array), {
      playlistId: 'pl2',
      quiet: true,
    });
    expect(library.playlists.map((p) => p.name)).toEqual(['Mine', 'Mine · 2']);
  });

  describe('when the playlist comes back split', () => {
    const part = (n: number, titles: string[]) => read(list(`Mine · ${n}`, titles));
    const partOrigin = (id: string, n: number, handled: string[]) => ({
      playlistId: id,
      sourceUrl: null,
      sourceName: `Mine · ${n}`,
      handledKeys: handled.map((title) => `tx:${title}|band`),
      updatedAt: 0,
    });

    it('looks at every part of a playlist that used to fit in one', async () => {
      kv.set(ORIGINS, origin(null));
      await state().add([part(1, ['a', 'b']), part(2, ['c'])], { refreshOf: 'mine' });
      await settled(['done']);
      expect(videosOf(0)).toEqual(['b', 'c']);
    });

    it('puts the new songs in the last part, whichever part was refreshed', async () => {
      library.playlists = [
        { id: 'one', name: 'Mine · 1', trackIds: [] },
        { id: 'two', name: 'Mine · 2', trackIds: [] },
      ];
      kv.set(ORIGINS, { one: partOrigin('one', 1, ['a']), two: partOrigin('two', 2, ['b']) });
      await state().add([part(1, ['new', 'a']), part(2, ['b']), part(3, ['tail'])], {
        refreshOf: 'one',
      });
      await settled(['done']);
      expect(videosOf(0)).toEqual(['new', 'tail']);
      expect(enqueue).toHaveBeenCalledWith(expect.any(Array), { playlistId: 'two', quiet: true });
    });

    it('leaves alone an earlier part that was never imported', async () => {
      library.playlists = [{ id: 'two', name: 'Mine · 2', trackIds: [] }];
      kv.set(ORIGINS, { two: partOrigin('two', 2, ['b']) });
      await state().add([part(1, ['unwanted']), part(2, ['b', 'c'])], { refreshOf: 'two' });
      await settled(['done']);
      expect(videosOf(0)).toEqual(['c']);
    });
  });

  it('loads originIds on resume', async () => {
    kv.set(ORIGINS, origin(URL));
    await state().resume();
    expect(state().originIds).toEqual(['mine']);
  });
});

describe('unchecked songs', () => {
  const skippedKeys = ['tx:x|band'];
  const handledOf = (id: string) =>
    (kv.get(ORIGINS) as Record<string, { handledKeys: string[] }>)[id]!.handledKeys;

  it('are stored in the job and end up handled by the origin', async () => {
    answerWith(() => doubtful('v'));
    await state().add([read(list('One', ['a'], URL))], { skippedKeys });
    await settled(['review']);
    expect(state().jobs[0]!.skippedKeys).toEqual(skippedKeys);
    const { id } = state().jobs[0]!;
    state().choose(id, 0, 'v');
    await state().confirmReview(id);
    expect(handledOf('pl1')).toEqual(['tx:a|band', 'tx:x|band']);
  });

  it('are not stored when there are none', async () => {
    answerWith(() => doubtful('v'));
    await state().add([read(list('One', ['a']))], { skippedKeys: [] });
    await settled(['review']);
    expect(state().jobs[0]).not.toHaveProperty('skippedKeys');
  });

  it('are not brought by a later refresh', async () => {
    await state().add([read(list('One', ['a'], URL))], { skippedKeys });
    await settled(['done']);
    readSpotifyLink.mockResolvedValue({
      ok: true,
      playlists: [read(list('One', ['a', 'x'], URL))],
    });
    await expect(state().refreshPlaylist('pl1')).resolves.toBe('nothing_new');
  });

  it('survive searching again', async () => {
    answerWith(() => ({ kind: 'missing', failed: true }));
    await state().add([read(list('One', ['a']))], { skippedKeys });
    await settled(['done']);
    answerWith(() => doubtful('v'));
    state().retrySearch(state().jobs[0]!.id);
    await settled(['review']);
    expect(state().jobs[0]!.skippedKeys).toEqual(skippedKeys);
  });

  it('on a refresh, only the new checked songs go into the existing playlist', async () => {
    library.playlists = [{ id: 'mine', name: 'Mine', trackIds: [] }];
    kv.set(ORIGINS, {
      mine: {
        playlistId: 'mine',
        sourceUrl: URL,
        sourceName: 'Mine',
        handledKeys: ['tx:a|band'],
        updatedAt: 0,
      },
    });
    await state().add([read(list('Mine', ['a', 'b'], URL))], { refreshOf: 'mine', skippedKeys });
    await settled(['done']);
    expect(videosOf(0)).toEqual(['b']);
    expect(enqueue).toHaveBeenCalledWith(expect.any(Array), { playlistId: 'mine', quiet: true });
    expect(resolvePlaylist).not.toHaveBeenCalled();
    expect(handledOf('mine')).toEqual(['tx:a|band', 'tx:b|band', 'tx:x|band']);
  });
});
