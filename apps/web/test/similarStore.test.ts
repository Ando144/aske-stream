import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EphemeralTrack } from '../src/similar/types';

const h = vi.hoisted(() => ({
  online: true,
  kv: new Map<string, unknown>(),
  library: { tracks: {} as Record<string, unknown>, order: [] as string[], playlists: [] },
  pending: { queued: [] as string[], current: null as string | null, results: [] as unknown[] },
  finished: null as null | ((r: unknown) => void),
}));

const toast = vi.fn();
const enqueue = vi.fn(async () => undefined);
const downloadSuggestion = vi.fn(async (_t: unknown) => undefined);
const applySuggestionResult = vi.fn();
const deleteSuggestionFiles = vi.fn(async (_id: string) => undefined);
const youtubeCandidates = vi.fn();
const pickFromLibrary = vi.fn();
const filterYoutube = vi.fn();

vi.mock('../src/native/platform', () => ({ isNative: true }));
vi.mock('../src/native/downloader', () => ({
  Downloader: {
    pending: async () => h.pending,
    addListener: async (_e: string, cb: (r: unknown) => void) => {
      h.finished = cb;
      return { remove: () => undefined };
    },
  },
}));
vi.mock('../src/offline/db', () => ({
  kvGet: async (k: string) => h.kv.get(k),
  kvSet: async (k: string, v: unknown) => void h.kv.set(k, v),
}));
vi.mock('../src/stats/repo', () => ({ idbStatsRepo: { listBetween: async () => [] } }));
vi.mock('../src/stores/library', () => ({ useLibrary: { getState: () => h.library } }));
vi.mock('../src/stores/connectivity', () => ({ canUseNetwork: () => h.online }));
vi.mock('../src/stores/downloads', () => ({ useDownloads: { getState: () => ({ enqueue }) } }));
vi.mock('../src/stores/ui', () => ({ toast }));
vi.mock('../src/similar/download', () => ({
  downloadSuggestion,
  applySuggestionResult,
  deleteSuggestionFiles,
}));
vi.mock('../src/similar/youtube', () => ({ youtubeCandidates }));
vi.mock('../src/similar/pick', () => ({ pickFromLibrary, filterYoutube }));
vi.mock('../src/stores/player', async () => {
  const { create } = await import('zustand');
  const usePlayer = create<Record<string, unknown>>((set, get) => ({
    currentId: null,
    queue: [] as string[],
    context: [] as string[],
    index: 0,
    suggested: [] as string[],
    setUpcoming: (upcoming: string[], suggested: string[]) => {
      const s = get() as { context: string[]; index: number };
      set({ context: [...s.context.slice(0, s.index + 1), ...upcoming], suggested });
    },
  }));
  return { usePlayer };
});

const { t } = await import('../src/i18n');
const { usePlayer } = await import('../src/stores/player');
const { useSimilar } = await import('../src/stores/similar');

const NOW = Date.UTC(2026, 0, 1, 12);
const MIN = 60_000;

function sug(id: string, over: Partial<EphemeralTrack['suggestion']> = {}, locations = {}) {
  return {
    id: `sg-${id}`,
    title: id,
    artist: 'x',
    locations,
    suggestion: {
      videoId: id,
      thumbnail: '',
      addedAt: NOW,
      playedAt: null,
      keptAt: null,
      ...over,
    },
  } as unknown as EphemeralTrack;
}
const video = (id: string) => ({ id, title: id, author: 'au', duration: 60, thumbnail: 't' });
const own = (n: number) => Array.from({ length: n }, (_, i) => `o${i}`);

function play(ctx: string[], index = 0, extra: Record<string, unknown> = {}) {
  usePlayer.setState({
    context: ctx,
    index,
    currentId: ctx[index] ?? null,
    queue: [],
    suggested: [],
    ...extra,
  });
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(NOW);
  h.online = true;
  h.kv.clear();
  h.pending = { queued: [], current: null, results: [] };
  for (const f of [
    toast,
    enqueue,
    downloadSuggestion,
    applySuggestionResult,
    deleteSuggestionFiles,
    youtubeCandidates,
    pickFromLibrary,
    filterYoutube,
  ])
    f.mockClear();
  pickFromLibrary.mockReturnValue([]);
  filterYoutube.mockReturnValue([]);
  youtubeCandidates.mockResolvedValue([]);
  h.library.tracks = Object.fromEntries(own(20).map((id) => [id, { id, title: id, artist: 'a' }]));
  h.library.order = own(20);
  useSimilar.setState({ tracks: {}, busy: false });
  play(own(10));
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => vi.useRealTimers());

describe('shuffleIn', () => {
  it('warns and does nothing when no song is playing', async () => {
    usePlayer.setState({ currentId: null });
    await useSimilar.getState().shuffleIn();
    expect(toast).toHaveBeenCalledWith(t('similar.nothingPlaying'));
    expect(youtubeCandidates).not.toHaveBeenCalled();
  });

  it('warns and adds nothing when offline', async () => {
    h.online = false;
    await useSimilar.getState().shuffleIn();
    expect(toast).toHaveBeenCalledWith(t('similar.offline'), 'error');
    expect(youtubeCandidates).not.toHaveBeenCalled();
  });

  it('adds nothing and warns when YouTube fails', async () => {
    youtubeCandidates.mockResolvedValue(null);
    pickFromLibrary.mockReturnValue(['o15']);
    const before = usePlayer.getState().context;
    await useSimilar.getState().shuffleIn();
    expect(toast).toHaveBeenCalledWith(t('similar.youtubeFailed'), 'error');
    expect(usePlayer.getState().context).toBe(before);
    expect(useSimilar.getState().busy).toBe(false);
  });

  it('tells the user when nothing similar was found', async () => {
    await useSimilar.getState().shuffleIn();
    expect(toast).toHaveBeenCalledWith(t('similar.none'));
    expect(usePlayer.getState().suggested).toEqual([]);
  });

  it('mixes library and YouTube picks into the upcoming songs and stores the YouTube ones', async () => {
    pickFromLibrary.mockReturnValue(['o15', 'o16']);
    youtubeCandidates.mockResolvedValue([video('A'), video('B')]);
    filterYoutube.mockReturnValue([video('A'), video('B')]);
    await useSimilar.getState().shuffleIn();
    const p = usePlayer.getState() as unknown as { context: string[]; suggested: string[] };
    expect(p.suggested.sort()).toEqual(['o15', 'o16', 'sg-A', 'sg-B']);
    expect(p.context[0]).toBe('o0');
    expect(p.context).toHaveLength(10 + 4);
    expect(Object.keys(useSimilar.getState().tracks).sort()).toEqual(['sg-A', 'sg-B']);
    expect(useSimilar.getState().tracks['sg-A']).toMatchObject({
      source: 'youtube',
      sourceRef: 'A',
      durationMs: 60_000,
      suggestion: { addedAt: NOW, playedAt: null, keptAt: null },
    });
    expect(toast).toHaveBeenCalledWith(t('similar.added', { count: 4 }));
    expect(useSimilar.getState().busy).toBe(false);
  });

  it('asks for at most 10 suggestions, however long the queue is', async () => {
    play(own(30));
    pickFromLibrary.mockReturnValue(own(20).map((_, i) => `l${i}`));
    await useSimilar.getState().shuffleIn();
    expect(pickFromLibrary.mock.calls[0]![3]).toBe(10);
    expect(usePlayer.getState().suggested).toHaveLength(10);
  });

  it('asks for at least 3 even with a short list', async () => {
    play(own(2));
    await useSimilar.getState().shuffleIn();
    expect(pickFromLibrary.mock.calls[0]![3]).toBe(3);
  });

  it('uses the current song and the next 5 own songs as seeds', async () => {
    await useSimilar.getState().shuffleIn();
    const seeds = youtubeCandidates.mock.calls[0]![0] as { id: string }[];
    expect(seeds.map((s) => s.id)).toEqual(['o0', 'o1', 'o2', 'o3', 'o4', 'o5']);
  });

  it('replaces the old suggestions when pressed again (they are not seeds nor excluded)', async () => {
    pickFromLibrary.mockReturnValue(['o15']);
    filterYoutube.mockReturnValue([video('A')]);
    await useSimilar.getState().shuffleIn();
    expect(usePlayer.getState().suggested).toContain('sg-A');
    pickFromLibrary.mockReturnValue(['o16']);
    filterYoutube.mockReturnValue([video('B')]);
    await useSimilar.getState().shuffleIn();
    const p = usePlayer.getState() as unknown as { context: string[]; suggested: string[] };
    expect(p.suggested.sort()).toEqual(['o16', 'sg-B']);
    expect(p.context).not.toContain('sg-A');
    expect(p.context).not.toContain('o15');
    const seeds = youtubeCandidates.mock.calls[1]![0] as { id: string }[];
    expect(seeds.every((s) => !s.id.startsWith('sg-'))).toBe(true);
    const exclude = pickFromLibrary.mock.calls[1]![2] as Set<string>;
    expect(exclude.has('sg-A')).toBe(false);
  });

  describe('when the player changes while searching', () => {
    async function changeDuringSearch(change: () => void) {
      pickFromLibrary.mockReturnValue(['o15']);
      filterYoutube.mockReturnValue([video('A')]);
      youtubeCandidates.mockImplementation(async () => {
        change();
        return [];
      });
      await useSimilar.getState().shuffleIn();
    }

    it('applies nothing if the song was skipped', async () => {
      await changeDuringSearch(() => usePlayer.setState({ index: 1, currentId: 'o1' }));
      expect(usePlayer.getState().suggested).toEqual([]);
      expect(Object.keys(useSimilar.getState().tracks)).toEqual([]);
      expect(toast).not.toHaveBeenCalled();
      expect(useSimilar.getState().busy).toBe(false);
    });

    it('applies nothing if the user switched to another list', async () => {
      const other = ['x0', 'x1', 'x2'];
      await changeDuringSearch(() => play(other));
      const p = usePlayer.getState() as unknown as { context: string[]; suggested: string[] };
      expect(p.context).toEqual(other);
      expect(p.suggested).toEqual([]);
    });

    it('applies nothing if shuffle reordered the list', async () => {
      const shuffled = [...own(10)].reverse();
      await changeDuringSearch(() => usePlayer.setState({ context: shuffled }));
      const p = usePlayer.getState() as unknown as { context: string[]; suggested: string[] };
      expect(p.context).toBe(shuffled);
      expect(p.suggested).toEqual([]);
    });
  });

  it('does nothing when already busy', async () => {
    useSimilar.setState({ busy: true });
    await useSimilar.getState().shuffleIn();
    expect(youtubeCandidates).not.toHaveBeenCalled();
  });

  it('shows a generic error and frees the button if something throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    youtubeCandidates.mockRejectedValue(new Error('boom'));
    await useSimilar.getState().shuffleIn();
    expect(toast).toHaveBeenCalledWith(t('toast.error'), 'error');
    expect(useSimilar.getState().busy).toBe(false);
  });
});

describe('cleanup', () => {
  it('deletes suggestions 15 minutes after they started playing', async () => {
    useSimilar.setState({
      tracks: {
        'sg-old': sug('old', { playedAt: NOW - 15 * MIN }),
        'sg-recent': sug('recent', { playedAt: NOW - 14 * MIN }),
      },
    });
    await useSimilar.getState().cleanup();
    expect(Object.keys(useSimilar.getState().tracks)).toEqual(['sg-recent']);
    expect(deleteSuggestionFiles).toHaveBeenCalledWith('sg-old');
    expect(deleteSuggestionFiles).toHaveBeenCalledTimes(1);
  });

  it('never deletes the song that is playing, however old', async () => {
    play(['o0', 'sg-cur']);
    usePlayer.setState({ index: 1, currentId: 'sg-cur' });
    useSimilar.setState({ tracks: { 'sg-cur': sug('cur', { playedAt: NOW - 99 * MIN }) } });
    await useSimilar.getState().cleanup();
    expect(Object.keys(useSimilar.getState().tracks)).toEqual(['sg-cur']);
  });

  it('keeps unplayed suggestions that are still in the list and drops those that left it', async () => {
    play(['o0', 'sg-wait']);
    useSimilar.setState({ tracks: { 'sg-wait': sug('wait'), 'sg-lost': sug('lost') } });
    await useSimilar.getState().cleanup();
    expect(Object.keys(useSimilar.getState().tracks)).toEqual(['sg-wait']);
    expect(deleteSuggestionFiles).toHaveBeenCalledWith('sg-lost');
  });

  it('still deletes the temporary copy of a saved song (the saved one is a separate normal download)', async () => {
    useSimilar.setState({
      tracks: { 'sg-kept': sug('kept', { playedAt: NOW - 30 * MIN, keptAt: NOW - 20 * MIN }) },
    });
    await useSimilar.getState().cleanup();
    expect(deleteSuggestionFiles).toHaveBeenCalledWith('sg-kept');
    expect(enqueue).not.toHaveBeenCalled();
  });
});

describe('keep', () => {
  it('queues a normal download with the video data and marks it kept', async () => {
    useSimilar.setState({ tracks: { 'sg-A': sug('A') } });
    await useSimilar.getState().keep('sg-A');
    expect(enqueue).toHaveBeenCalledWith(
      [{ videoId: 'A', title: 'A', author: 'x', thumbnail: '' }],
      { quiet: true },
    );
    expect(useSimilar.getState().tracks['sg-A']!.suggestion.keptAt).toBe(NOW);
    expect(toast).toHaveBeenCalledWith(t('similar.kept'));
  });

  it('ignores unknown ids', async () => {
    await useSimilar.getState().keep('sg-nope');
    expect(enqueue).not.toHaveBeenCalled();
  });
});

describe('init: prefetch window and playing marks', () => {
  // init() runs once per module instance, so each test loads fresh stores.
  let S: typeof useSimilar;
  let P: typeof usePlayer;
  const playIn = (ctx: string[]) =>
    P.setState({ context: ctx, index: 0, currentId: ctx[0] ?? null, queue: [], suggested: [] });
  beforeEach(async () => {
    vi.resetModules();
    S = (await import('../src/stores/similar')).useSimilar;
    P = (await import('../src/stores/player')).usePlayer;
  });
  // Old store instances stay subscribed to the shared player mock: empty them so they stay quiet.
  afterEach(() => S.setState({ tracks: {} }));
  it('downloads only the current and next 2 suggestions (3 ahead)', async () => {
    const ids = ['a', 'b', 'c', 'd'].map((x) => `sg-${x}`);
    h.kv.set('similar-v1', Object.fromEntries(ids.map((id) => [id, sug(id.slice(3))])));
    playIn(['o0', ...ids]);
    await S.getState().init();
    expect(downloadSuggestion.mock.calls.map((c) => (c[0] as EphemeralTrack).id)).toEqual([
      'sg-a',
      'sg-b',
    ]);
  });

  it('does not download suggestions that are on the device or already failed', async () => {
    h.kv.set('similar-v1', {
      'sg-a': sug('a', {}, { device: true }),
      'sg-b': sug('b', { failed: true }),
      'sg-c': sug('c'),
    });
    playIn(['sg-a', 'sg-b', 'sg-c']);
    await S.getState().init();
    expect(downloadSuggestion.mock.calls.map((c) => (c[0] as EphemeralTrack).id)).toEqual(['sg-c']);
  });

  it('marks a suggestion as failed when starting its download throws', async () => {
    downloadSuggestion.mockRejectedValueOnce(new Error('no engine'));
    h.kv.set('similar-v1', { 'sg-a': sug('a') });
    playIn(['o0', 'sg-a']);
    await S.getState().init();
    await vi.waitFor(() => expect(S.getState().tracks['sg-a']!.suggestion.failed).toBe(true));
  });

  it('records playedAt when a suggestion starts playing, only the first time', async () => {
    h.kv.set('similar-v1', { 'sg-a': sug('a', {}, { device: true }) });
    playIn(['o0', 'sg-a']);
    await S.getState().init();
    P.setState({ currentId: 'sg-a', index: 1 });
    expect(S.getState().tracks['sg-a']!.suggestion.playedAt).toBe(NOW);
    vi.setSystemTime(NOW + 5 * MIN);
    P.setState({ currentId: 'o0', index: 0 });
    P.setState({ currentId: 'sg-a', index: 1 });
    expect(S.getState().tracks['sg-a']!.suggestion.playedAt).toBe(NOW);
  });

  it('cleans expired suggestions on open and again every minute while open', async () => {
    h.kv.set('similar-v1', {
      'sg-old': sug('old', { playedAt: NOW - 20 * MIN }),
      'sg-soon': sug('soon', { playedAt: NOW - 14.5 * MIN }),
    });
    playIn(['o0']);
    await S.getState().init();
    expect(Object.keys(S.getState().tracks)).toEqual(['sg-soon']);
    await vi.advanceTimersByTimeAsync(61_000);
    expect(Object.keys(S.getState().tracks)).toEqual([]);
  });

  it('applies downloads that finished while the app was closed', async () => {
    h.kv.set('similar-v1', { 'sg-a': sug('a') });
    h.pending.results = [{ jobId: 'sg-a', ok: true }];
    applySuggestionResult.mockResolvedValue({
      locations: { device: true },
      mime: 'audio/webm',
      sizeBytes: 5,
      durationMs: 1000,
    });
    playIn(['o0', 'sg-a']);
    await S.getState().init();
    expect(S.getState().tracks['sg-a']!.locations).toEqual({ device: true });
  });

  it('deletes the audio of a finished download whose suggestion no longer exists', async () => {
    h.pending.results = [{ jobId: 'sg-gone', ok: true }];
    applySuggestionResult.mockResolvedValue({ failed: true });
    await S.getState().init();
    expect(deleteSuggestionFiles).toHaveBeenCalledWith('sg-gone');
  });
});
