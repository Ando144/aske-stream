import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PRIORITY } from '../src/downloads/types';
import type { EphemeralTrack } from '../src/similar/types';
import {
  applySuggestionResult,
  deleteSuggestionFiles,
  downloadSuggestion,
  enqueue,
  filterYoutube,
  h,
  pickFromLibrary,
  recordKeep,
  retry,
  toast,
  youtubeCandidates,
} from './similarStoreMocks';
import { setupSimilarStore, NOW, MIN, sug, video, own, play } from './similarStoreSetup';

const m = await vi.hoisted(() => import('./similarStoreMocks'));

vi.mock('../src/native/platform', () => m.platform);
vi.mock('../src/native/downloader', () => m.downloader);
vi.mock('../src/offline/db', () => m.db);
vi.mock('../src/stats/repo', () => m.statsRepo);
vi.mock('../src/stores/library', () => m.library);
vi.mock('../src/stores/connectivity', () => m.connectivity);
vi.mock('../src/stores/downloads', () => m.downloads);
vi.mock('../src/stores/ui', () => m.ui);
vi.mock('../src/stores/taste', () => m.taste);
vi.mock('../src/similar/download', () => m.download);
vi.mock('../src/similar/youtube', () => m.youtube);
vi.mock('../src/similar/pick', () => m.pick);
vi.mock('../src/stores/prefs', () => m.prefs());
vi.mock('../src/stores/player', () => m.player());

const { t } = await import('../src/i18n');
const actualPick =
  await vi.importActual<typeof import('../src/similar/pick')>('../src/similar/pick');
const { usePrefs } = await import('../src/stores/prefs');
const { usePlayer } = await import('../src/stores/player');
const { useSimilar } = await import('../src/stores/similar');

setupSimilarStore();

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

  describe('only new songs (own library switch off)', () => {
    beforeEach(() => {
      usePrefs.setState({ similarIncludeOwn: false });
      filterYoutube.mockImplementation(actualPick.filterYoutube);
      pickFromLibrary.mockReturnValue(['o15']);
    });

    it('never picks from the library and asks YouTube for the whole count', async () => {
      youtubeCandidates.mockResolvedValue([video('A'), video('B'), video('C')]);
      await useSimilar.getState().shuffleIn();
      expect(pickFromLibrary).not.toHaveBeenCalled();
      expect(usePlayer.getState().suggested.sort()).toEqual(['sg-A', 'sg-B', 'sg-C']);
    });

    it('drops videos that match a library song by id or by title and artist', async () => {
      h.library.tracks = {
        o0: { id: 'o0', title: 'Own', artist: 'a', sourceRef: 'X' },
        o1: { id: 'o1', title: 'Hello', artist: 'Adele' },
      };
      youtubeCandidates.mockResolvedValue([
        video('X'),
        { id: 'Y', title: 'Adele - Hello (Official Video)', author: 'AdeleVEVO', duration: 60 },
        video('Z'),
      ]);
      await useSimilar.getState().shuffleIn();
      expect(usePlayer.getState().suggested).toEqual(['sg-Z']);
    });

    it('says there is nothing new when YouTube only offers known songs', async () => {
      await useSimilar.getState().shuffleIn();
      expect(toast).toHaveBeenCalledWith(t('similar.noneNew'));
    });
  });

  it('with the switch on, library songs are mixed in', async () => {
    pickFromLibrary.mockReturnValue(['o15']);
    await useSimilar.getState().shuffleIn();
    expect(usePlayer.getState().suggested).toEqual(['o15']);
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

  it('uses the current song and the next 3 own songs as seeds', async () => {
    await useSimilar.getState().shuffleIn();
    const seeds = youtubeCandidates.mock.calls[0]![0] as { id: string }[];
    expect(seeds.map((s) => s.id)).toEqual(['o0', 'o1', 'o2', 'o3']);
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

  it('waits for a refill in flight instead of losing its result', async () => {
    vi.resetModules();
    const S = (await import('../src/stores/similar')).useSimilar;
    const P = (await import('../src/stores/player')).usePlayer;
    usePrefs.setState({ similarIncludeOwn: false });
    let release!: (v: ReturnType<typeof video>[]) => void;
    youtubeCandidates.mockReturnValueOnce(new Promise((r) => (release = r)));
    youtubeCandidates.mockResolvedValue(Array.from({ length: 12 }, (_, i) => video(`w${i}`)));
    P.setState({ context: own(30), index: 0, currentId: 'o0', queue: [], suggested: [] });
    await S.getState().init();
    P.setState({ similarOn: true, index: 1, currentId: 'o1' });
    await vi.waitFor(() => expect(youtubeCandidates).toHaveBeenCalledTimes(1));
    const run = S.getState().shuffleIn();
    await Promise.resolve();
    expect(youtubeCandidates).toHaveBeenCalledTimes(1);
    release(Array.from({ length: 12 }, (_, i) => video(`r${i}`)));
    await run;
    expect(youtubeCandidates).toHaveBeenCalledTimes(2);
    expect(S.getState().busy).toBe(false);
    P.setState({ similarOn: false });
  });

  it('shows a generic error and frees the button if something throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    youtubeCandidates.mockRejectedValue(new Error('boom'));
    await useSimilar.getState().shuffleIn();
    expect(toast).toHaveBeenCalledWith(t('toast.error'), 'error');
    expect(useSimilar.getState().busy).toBe(false);
  });
});

describe('refill', () => {
  let S: typeof useSimilar;
  let P: typeof usePlayer;
  let tick = 0;
  beforeEach(async () => {
    vi.resetModules();
    S = (await import('../src/stores/similar')).useSimilar;
    P = (await import('../src/stores/player')).usePlayer;
    usePrefs.setState({ similarIncludeOwn: false });
    filterYoutube.mockImplementation(actualPick.filterYoutube);
    youtubeCandidates.mockResolvedValue(Array.from({ length: 12 }, (_, i) => video(`n${i}`)));
    P.setState({ context: own(30), index: 0, currentId: 'o0', queue: [], suggested: [] });
    await S.getState().init();
  });
  afterEach(() => {
    P.setState({ similarOn: false });
    S.setState({ tracks: {} });
  });
  const step = (similarOn: boolean, suggested: string[]) => {
    const ctx = [...own(30), ...suggested];
    tick++;
    P.setState({ similarOn, suggested, context: ctx, index: tick, currentId: ctx[tick] ?? null });
  };

  it('asks for the missing ones when 2 are pending and keeps at most 10', async () => {
    const two = ['sg-p1', 'sg-p2'];
    S.setState({ tracks: { 'sg-p1': sug('p1'), 'sg-p2': sug('p2') } });
    step(true, two);
    await vi.waitFor(() => expect((P.getState().suggested as string[]).length).toBe(10));
    const suggested = P.getState().suggested as string[];
    expect(new Set(suggested).size).toBe(10);
    expect(toast).not.toHaveBeenCalled();
  });

  it('does nothing with 3 pending or with similar songs off', async () => {
    step(true, ['sg-p1', 'sg-p2', 'sg-p3']);
    step(false, ['sg-p1']);
    await Promise.resolve();
    expect(youtubeCandidates).not.toHaveBeenCalled();
  });

  it('does not suggest a song that already played, even if its audio was deleted', async () => {
    for (const off of h.unsubscribers.splice(0)) off();
    h.kv.set('similar-seen-v1', { n0: { title: 'n0', artist: 'au-n0', at: NOW } });
    vi.resetModules();
    S = (await import('../src/stores/similar')).useSimilar;
    P = (await import('../src/stores/player')).usePlayer;
    P.setState({ context: own(30), index: 0, currentId: 'o0', queue: [], suggested: [] });
    await S.getState().init();
    step(true, []);
    await vi.waitFor(() => expect((P.getState().suggested as string[]).length).toBe(10));
    expect(P.getState().suggested).not.toContain('sg-n0');
  });

  it('waits 5 minutes after a failure before trying again', async () => {
    youtubeCandidates.mockResolvedValue(null);
    step(true, []);
    await vi.waitFor(() => expect(youtubeCandidates).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalled());
    step(true, []);
    expect(youtubeCandidates).toHaveBeenCalledTimes(1);
    vi.setSystemTime(NOW + 6 * MIN);
    step(true, []);
    await vi.waitFor(() => expect(youtubeCandidates).toHaveBeenCalledTimes(2));
  });
});

describe('suggestion gate', () => {
  let S: typeof useSimilar;
  let gate: typeof import('../src/player/suggestionGate');
  beforeEach(async () => {
    vi.resetModules();
    S = (await import('../src/stores/similar')).useSimilar;
    gate = await import('../src/player/suggestionGate');
    h.kv.set('similar-v1', {
      'sg-dev': sug('dev', {}, { device: true }),
      'sg-bad': sug('bad', { failed: true }),
      'sg-new': sug('new'),
    });
    (await import('../src/stores/player')).usePlayer.setState({
      context: ['sg-dev', 'o1', 'o2', 'sg-bad', 'sg-new'],
      index: 0,
      currentId: 'sg-dev',
      queue: [],
      suggested: [],
    });
    await S.getState().init();
    downloadSuggestion.mockClear();
  });
  afterEach(() => {
    gate.registerSuggestionGate(null);
    S.setState({ tracks: {} });
  });

  it('reports none, failed and pending', () => {
    expect(gate.suggestionStatus('o1')).toBe('none');
    expect(gate.suggestionStatus('sg-dev')).toBe('none');
    expect(gate.suggestionStatus('sg-bad')).toBe('failed');
    expect(gate.suggestionStatus('sg-gone')).toBe('failed');
    expect(gate.suggestionStatus('sg-new')).toBe('pending');
  });

  it('wait starts the download and resolves when it is on the device', async () => {
    const done = gate.waitForSuggestionReady('sg-new', new AbortController().signal);
    expect(downloadSuggestion).toHaveBeenCalledTimes(1);
    const track = S.getState().tracks['sg-new']!;
    S.setState({
      tracks: { ...S.getState().tracks, 'sg-new': { ...track, locations: { device: true } } },
    });
    await expect(done).resolves.toBe('ready');
  });

  it('every wait asks as `now` again: the phone may have lowered it meanwhile', async () => {
    const ctl = new AbortController();
    const first = gate.waitForSuggestionReady('sg-new', ctl.signal);
    void gate.waitForSuggestionReady('sg-new', ctl.signal);
    expect(downloadSuggestion.mock.calls.map((c) => c[1])).toEqual([PRIORITY.now, PRIORITY.now]);
    ctl.abort();
    await expect(first).resolves.toBe('cancelled');
  });

  it('wait fails right away for a missing suggestion', async () => {
    await expect(
      gate.waitForSuggestionReady('sg-gone', new AbortController().signal),
    ).resolves.toBe('failed');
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

  it('keeps the played songs of a replaced mix until another list plays', async () => {
    const heard = { playedAt: NOW - 16 * MIN };
    const mix = ['o0', 'sg-mix', 'o1'];
    // `sg-similar` was mixed in afterwards by "Add similar songs": it still expires.
    play([...mix, 'sg-similar'], 2, { original: mix });
    useSimilar.setState({
      tracks: { 'sg-mix': sug('mix', heard), 'sg-similar': sug('similar', heard) },
    });
    await useSimilar.getState().cleanup();
    expect(Object.keys(useSimilar.getState().tracks)).toEqual(['sg-mix']);
    play(own(3), 0, { original: own(3) });
    await useSimilar.getState().cleanup();
    expect(useSimilar.getState().tracks).toEqual({});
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
    expect(toast).not.toHaveBeenCalled();
  });

  it('marks it before the download is queued and only the first time', async () => {
    useSimilar.setState({ tracks: { 'sg-A': sug('A') } });
    const kept = useSimilar.getState().keep('sg-A');
    expect(useSimilar.getState().tracks['sg-A']!.suggestion.keptAt).toBe(NOW);
    expect(recordKeep).toHaveBeenCalledTimes(1);
    expect(await kept).toBe(true);
    await useSimilar.getState().keep('sg-A');
    expect(recordKeep).toHaveBeenCalledTimes(1);
  });

  it('retries the failed download instead of queuing another', async () => {
    h.jobs = [{ id: 'j1', videoId: 'A', status: 'error', createdAt: 1 }];
    useSimilar.setState({ tracks: { 'sg-A': sug('A') } });
    await useSimilar.getState().keep('sg-A');
    expect(retry).toHaveBeenCalledWith('j1');
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('downloads nothing when the library already has it', async () => {
    h.library.tracks = { s: { id: 's', source: 'youtube', sourceRef: 'A' } };
    useSimilar.setState({ tracks: { 'sg-A': sug('A') } });
    expect(await useSimilar.getState().keep('sg-A')).toBe(true);
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('ignores unknown ids', async () => {
    expect(await useSimilar.getState().keep('sg-nope')).toBe(false);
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

  it('does not count a suggestion that failed to prepare as played', async () => {
    h.kv.set('similar-v1', { 'sg-a': sug('a', { failed: true }) });
    playIn(['o0', 'sg-a']);
    await S.getState().init();
    P.setState({ currentId: 'sg-a', index: 1, preparingId: 'sg-a' });
    P.setState({ preparingId: null });
    expect(S.getState().tracks['sg-a']!.suggestion.playedAt).toBeNull();
    expect(h.kv.get('similar-seen-v1')).toBeUndefined();
  });

  it('counts it as played when preparation ends and it is ready', async () => {
    h.kv.set('similar-v1', { 'sg-a': sug('a') });
    playIn(['o0', 'sg-a']);
    await S.getState().init();
    P.setState({ currentId: 'sg-a', index: 1, preparingId: 'sg-a' });
    expect(S.getState().tracks['sg-a']!.suggestion.playedAt).toBeNull();
    S.setState({
      tracks: { 'sg-a': { ...S.getState().tracks['sg-a']!, locations: { device: true } } },
    });
    P.setState({ preparingId: null });
    expect(S.getState().tracks['sg-a']!.suggestion.playedAt).toBe(NOW);
  });

  it('remembers what played, so it is not suggested again after its audio is deleted', async () => {
    h.kv.set('similar-v1', { 'sg-a': sug('a', {}, { device: true }) });
    playIn(['o0', 'sg-a']);
    await S.getState().init();
    P.setState({ currentId: 'sg-a', index: 1 });
    expect(h.kv.get('similar-seen-v1')).toMatchObject({ a: { title: 'a', at: NOW } });
    S.setState({ tracks: {} });
    P.setState({ currentId: 'o0', index: 0 });
    filterYoutube.mockImplementation(actualPick.filterYoutube);
    usePrefs.setState({ similarIncludeOwn: false });
    youtubeCandidates.mockResolvedValue([video('a'), video('b')]);
    await S.getState().shuffleIn();
    expect(P.getState().suggested).toEqual(['sg-b']);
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
