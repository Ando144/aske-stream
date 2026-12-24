import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cancel,
  deleteSuggestionFiles,
  applySuggestionResult,
  downloadSuggestion,
  filterYoutube,
  h,
  loadAffinity,
  pickFromLibrary,
  recordKeep,
  toast,
  youtubeCandidates,
} from './similarStoreMocks';
import { PRIORITY } from '../src/downloads/types';
import type { EphemeralTrack } from '../src/similar/types';
import { setupSimilarStore, NOW, MIN, sug, video, own } from './similarStoreSetup';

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
const { setProtectedSuggestions } = await import('../src/similar/protect');

setupSimilarStore();

const player = () => usePlayer.getState() as unknown as { context: string[]; suggested: string[] };

/** A search that stays open until the test answers it. */
function openSearch() {
  let answer!: (v: ReturnType<typeof video>[]) => void;
  let fail!: (err: Error) => void;
  youtubeCandidates.mockReturnValueOnce(
    new Promise((resolve, reject) => {
      answer = resolve;
      fail = reject;
    }),
  );
  return { answer: (v = [video('late')]) => answer(v), fail };
}

const searching = (times = 1) =>
  vi.waitFor(() => expect(youtubeCandidates).toHaveBeenCalledTimes(times));

describe('turning off', () => {
  beforeEach(() => {
    usePrefs.setState({ similarIncludeOwn: false });
    filterYoutube.mockImplementation(actualPick.filterYoutube);
  });

  it('toggle turns on when off and off when on', async () => {
    youtubeCandidates.mockResolvedValue([video('A')]);
    await useSimilar.getState().toggle();
    expect(player().suggested).toEqual(['sg-A']);
    usePlayer.setState({ similarOn: true });
    await useSimilar.getState().toggle();
    expect(player().suggested).toEqual([]);
    expect(player().context).toEqual(own(10));
    expect(toast).toHaveBeenLastCalledWith(t('similar.turnedOff'));
    expect(useSimilar.getState().tracks).toEqual({});
  });

  it('drops the answer of a search that was cancelled', async () => {
    const search = openSearch();
    const run = useSimilar.getState().toggle();
    await searching();
    await useSimilar.getState().toggle();
    expect(useSimilar.getState().busy).toBe(false);
    const before = player().context;
    toast.mockClear();
    search.answer();
    await run;
    expect(player().context).toBe(before);
    expect(useSimilar.getState().tracks).toEqual({});
    expect(toast).not.toHaveBeenCalled();
  });

  it('says nothing when a cancelled search fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const search = openSearch();
    const run = useSimilar.getState().shuffleIn();
    await searching();
    useSimilar.getState().turnOff();
    toast.mockClear();
    search.fail(new Error('late'));
    await run;
    expect(toast).not.toHaveBeenCalled();
  });

  it('can be turned on again without waiting for the old search', async () => {
    const old = openSearch();
    const first = useSimilar.getState().shuffleIn();
    await searching();
    useSimilar.getState().turnOff();
    const next = openSearch();
    const second = useSimilar.getState().shuffleIn();
    await searching(2);
    old.answer();
    await first;
    expect(useSimilar.getState().busy).toBe(true);
    next.answer([video('new')]);
    await second;
    expect(player().suggested).toEqual(['sg-new']);
    expect(useSimilar.getState().busy).toBe(false);
  });
});

describe('taste', () => {
  beforeEach(() => {
    usePrefs.setState({ similarIncludeOwn: false });
    filterYoutube.mockImplementation(actualPick.filterYoutube);
  });
  const found = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      ...video(`v${i}`),
      author: i < 8 ? `a` : `new${i}`,
      relation: 1,
    }));

  it('orders the candidates by taste and passes it to the library picks', async () => {
    const affinity = (song: { title: string }) => (song.title === 'B' ? 1 : 0);
    loadAffinity.mockResolvedValue(affinity);
    usePrefs.setState({ similarIncludeOwn: true });
    youtubeCandidates.mockResolvedValue([
      { ...video('A'), relation: 1 },
      { ...video('B'), relation: 1 },
    ]);
    await useSimilar.getState().shuffleIn();
    expect(player().suggested).toEqual(['sg-B', 'sg-A']);
    expect(pickFromLibrary.mock.calls[0]![1]).toMatchObject({ affinity });
  });

  it('keeps room for artists the library does not have', async () => {
    h.library.tracks = { o0: { id: 'o0', title: 'o0', artist: 'a' } };
    filterYoutube.mockImplementation((videos: unknown[]) => videos);
    youtubeCandidates.mockResolvedValue(found(10));
    await useSimilar.getState().shuffleIn();
    expect(filterYoutube.mock.calls[0]![2]).toBe(Infinity);
    expect(player().suggested).toEqual(['sg-v0', 'sg-v1', 'sg-v2', 'sg-v8']);
  });

  it('records a kept suggestion', async () => {
    useSimilar.setState({ tracks: { 'sg-A': sug('A') } });
    await useSimilar.getState().keep('sg-A');
    expect(recordKeep).toHaveBeenCalledWith({ trackId: 'sg-A', title: 'A', artist: 'x' });
  });

  it('does not seed a refill from a suggestion that is disliked', async () => {
    for (const [value, seeded] of [
      [-0.5, false],
      [0, true],
    ] as const) {
      vi.resetModules();
      const S = (await import('../src/stores/similar')).useSimilar;
      const P = (await import('../src/stores/player')).usePlayer;
      youtubeCandidates.mockClear();
      loadAffinity.mockResolvedValue(() => value);
      h.kv.set('similar-v1', { 'sg-old': sug('old', { playedAt: NOW }) });
      P.setState({ context: own(30), index: 0, currentId: 'o0', queue: [], suggested: [] });
      await S.getState().init();
      P.setState({ similarOn: true, index: 1, currentId: 'o1' });
      await searching();
      const seeds = youtubeCandidates.mock.calls[0]![0] as { id: string }[];
      expect(seeds.some((s) => s.id === 'sg-old')).toBe(seeded);
      for (const off of h.unsubscribers.splice(0)) off();
    }
  });
});

describe('turning off during a refill', () => {
  async function refilling() {
    vi.resetModules();
    const S = (await import('../src/stores/similar')).useSimilar;
    const P = (await import('../src/stores/player')).usePlayer;
    usePrefs.setState({ similarIncludeOwn: false });
    filterYoutube.mockImplementation(actualPick.filterYoutube);
    P.setState({ context: own(30), index: 0, currentId: 'o0', queue: [], suggested: [] });
    await S.getState().init();
    const search = openSearch();
    P.setState({ similarOn: true, index: 1, currentId: 'o1' });
    await searching();
    return { S, P, search };
  }

  it('leaves the list alone when the answer arrives', async () => {
    const { S, P, search } = await refilling();
    S.getState().turnOff();
    const before = P.getState().context;
    toast.mockClear();
    search.answer();
    await new Promise((r) => setTimeout(r, 0));
    expect(P.getState().context).toBe(before);
    expect(S.getState().tracks).toEqual({});
    expect(toast).not.toHaveBeenCalled();
  });

  it('a late failure does not delay the next refill', async () => {
    const { S, P, search } = await refilling();
    S.getState().turnOff();
    search.fail(new Error('late'));
    await new Promise((r) => setTimeout(r, 0));
    P.setState({ similarOn: true, index: 2, currentId: 'o2' });
    await searching(2);
    P.setState({ similarOn: false });
  });
});

describe('mix support', () => {
  it('adopt adds the missing videos without touching the others', () => {
    const old = sug('A', { playedAt: NOW });
    useSimilar.setState({ tracks: { 'sg-A': old } });
    const ids = useSimilar.getState().adopt([video('A'), video('B')]);
    expect(ids).toEqual(['sg-A', 'sg-B']);
    expect(useSimilar.getState().tracks['sg-A']).toBe(old);
    expect(useSimilar.getState().tracks['sg-B']).toMatchObject({ sourceRef: 'B' });
  });

  it('preload retries a failed download and resolves when it ends', async () => {
    useSimilar.setState({ tracks: { 'sg-A': sug('A', { failed: true }) } });
    const done = useSimilar.getState().preload('sg-A');
    expect(downloadSuggestion).toHaveBeenCalledTimes(1);
    useSimilar.setState({ tracks: { 'sg-A': sug('A', {}, { device: true }) } });
    await expect(done).resolves.toBe('ready');
  });

  it('retryFailed clears the mark and downloads nothing', () => {
    useSimilar.setState({ tracks: { 'sg-A': sug('A', { failed: true }) } });
    useSimilar.getState().retryFailed(['sg-A', 'sg-none']);
    expect(useSimilar.getState().tracks['sg-A']!.suggestion.failed).toBe(false);
    expect(downloadSuggestion).not.toHaveBeenCalled();
  });

  it('known gives a new object each time, with library and suggested songs', () => {
    useSimilar.setState({ tracks: { 'sg-A': sug('A') } });
    const known = useSimilar.getState().known();
    expect(known.videoIds.has('A')).toBe(true);
    expect(useSimilar.getState().known()).not.toBe(known);
  });

  it('is ready once init has finished', async () => {
    vi.resetModules();
    const S = (await import('../src/stores/similar')).useSimilar;
    expect(S.getState().ready).toBe(false);
    await S.getState().init();
    expect(S.getState().ready).toBe(true);
  });

  it('keeps a protected suggestion that played more than 15 minutes ago', async () => {
    setProtectedSuggestions(() => new Set(['sg-A']));
    useSimilar.setState({
      tracks: {
        'sg-A': sug('A', { playedAt: NOW - 16 * MIN }),
        'sg-B': sug('B', { playedAt: NOW - 16 * MIN }),
      },
    });
    await useSimilar.getState().cleanup();
    expect(Object.keys(useSimilar.getState().tracks)).toEqual(['sg-A']);
  });

  it('cancels the download of a suggestion it deletes, even if cancelling fails', async () => {
    cancel.mockRejectedValue(new Error('nope'));
    useSimilar.setState({ tracks: { 'sg-A': sug('A') } });
    void useSimilar.getState().preload('sg-A');
    await useSimilar.getState().cleanup();
    expect(cancel).toHaveBeenCalledWith({ jobId: 'sg-A' });
    expect(deleteSuggestionFiles).toHaveBeenCalledWith('sg-A');
    expect(useSimilar.getState().tracks).toEqual({});
  });
});

describe('canceled downloads', () => {
  /** Fresh stores with `sg-A` next in the list, so init starts its download. */
  async function downloading() {
    vi.resetModules();
    const S = (await import('../src/stores/similar')).useSimilar;
    const P = (await import('../src/stores/player')).usePlayer;
    h.kv.set('similar-v1', { 'sg-A': sug('A') });
    P.setState({ context: ['o0', 'sg-A'], index: 0, currentId: 'o0', queue: [], suggested: [] });
    await S.getState().init();
    expect(downloadSuggestion).toHaveBeenCalledTimes(1);
    return { S, P };
  }
  async function answerCanceled() {
    h.finished!({ jobId: 'sg-A', ok: false, code: 'canceled' });
    await new Promise((r) => setTimeout(r, 0));
  }
  /** Deleting cancels the download; then the same video is suggested again. */
  async function cancelAndAdopt({ S, P }: Awaited<ReturnType<typeof downloading>>) {
    P.setState({ context: ['o0'] });
    await S.getState().cleanup();
    expect(cancel).toHaveBeenCalledWith({ jobId: 'sg-A' });
    S.getState().adopt([video('A')]);
  }

  beforeEach(() => applySuggestionResult.mockResolvedValue({ failed: true }));

  it('asks again for an adopted song instead of marking it as failed', async () => {
    const stores = await downloading();
    await cancelAndAdopt(stores);
    stores.P.setState({ context: ['o0', 'sg-A'] });
    await answerCanceled();
    expect(applySuggestionResult).toHaveBeenCalledTimes(1);
    expect(stores.S.getState().tracks['sg-A']!.suggestion.failed).toBeFalsy();
    expect(downloadSuggestion).toHaveBeenCalledTimes(3);
    stores.S.setState({ tracks: {} });
  });

  it('asks again for one being preloaded that is not in the list', async () => {
    const stores = await downloading();
    await cancelAndAdopt(stores);
    const done = stores.S.getState().preload('sg-A');
    await answerCanceled();
    expect(downloadSuggestion).toHaveBeenCalledTimes(3);
    stores.S.setState({ tracks: { 'sg-A': sug('A', {}, { device: true }) } });
    await expect(done).resolves.toBe('ready');
    stores.S.setState({ tracks: {} });
  });

  it('gives up if the phone keeps canceling on its own', async () => {
    const { S } = await downloading();
    await answerCanceled();
    expect(downloadSuggestion).toHaveBeenCalledTimes(2);
    await answerCanceled();
    await answerCanceled();
    expect(downloadSuggestion).toHaveBeenCalledTimes(2);
    expect(S.getState().tracks['sg-A']!.suggestion.failed).toBe(true);
    S.setState({ tracks: {} });
  });

  it('only cleans up the result of a song that was removed', async () => {
    const { S, P } = await downloading();
    P.setState({ context: ['o0'] });
    await S.getState().cleanup();
    await answerCanceled();
    expect(applySuggestionResult).toHaveBeenCalledTimes(1);
    expect(downloadSuggestion).toHaveBeenCalledTimes(1);
    expect(S.getState().tracks).toEqual({});
  });
});

describe('download priority', () => {
  /** Fresh stores and gate; `ids` are stored suggestions, `ahead` the ones next in the list. */
  async function start(ids: string[], ahead: string[] = []) {
    vi.resetModules();
    const S = (await import('../src/stores/similar')).useSimilar;
    const P = (await import('../src/stores/player')).usePlayer;
    const gate = await import('../src/player/suggestionGate');
    h.kv.set('similar-v1', Object.fromEntries(ids.map((id) => [`sg-${id}`, sug(id)])));
    // The rest sit further down the list: kept by the cleanup, but not prefetched.
    const later = ids.filter((id) => !ahead.includes(id));
    const context = ['o0', ...ahead.map((id) => `sg-${id}`), 'o1', 'o2'];
    context.push(...later.map((id) => `sg-${id}`));
    P.setState({ context, index: 0, currentId: 'o0', queue: [], suggested: [] });
    await S.getState().init();
    const touch = (id: string) =>
      void gate.waitForSuggestionReady(`sg-${id}`, new AbortController().signal);
    return { S, P, touch };
  }
  const asked = () =>
    downloadSuggestion.mock.calls.map((c) => {
      const [track, priority] = c as unknown as [EphemeralTrack, number];
      return `${track.id} ${priority}`;
    });

  it('asks as `soon` for the ones about to play and as `mix` for a preload', async () => {
    const { S } = await start(['A', 'B'], ['A']);
    void S.getState().preload('sg-B');
    expect(asked()).toEqual([`sg-A ${PRIORITY.soon}`, `sg-B ${PRIORITY.mix}`]);
    S.setState({ tracks: {} });
  });

  it('asks as `now` for a touched song already asked as `mix`', async () => {
    const { S, touch } = await start(['A']);
    void S.getState().preload('sg-A');
    touch('A');
    expect(asked()).toEqual([`sg-A ${PRIORITY.mix}`, `sg-A ${PRIORITY.now}`]);
    S.setState({ tracks: {} });
  });

  it('leaves the last touched as `now` after A, B and A again', async () => {
    const { S, touch } = await start(['A', 'B']);
    touch('A');
    touch('B');
    touch('A');
    expect(asked()).toEqual(['sg-A 3', 'sg-B 3', 'sg-A 3']);
    S.setState({ tracks: {} });
  });

  it('does not repeat an equal or lower request, but raises a higher one', async () => {
    const { S, P } = await start(['A']);
    void S.getState().preload('sg-A');
    void S.getState().preload('sg-A');
    P.setState({ context: ['o0', 'sg-A'] });
    P.setState({ context: ['o0', 'sg-A', 'o1'] });
    void S.getState().preload('sg-A');
    expect(asked()).toEqual([`sg-A ${PRIORITY.mix}`, `sg-A ${PRIORITY.soon}`]);
    S.setState({ tracks: {} });
  });

  it('raises what the phone already had when the app opened', async () => {
    h.pending.queued = ['sg-A'];
    const { S } = await start(['A'], ['A']);
    expect(asked()).toEqual([`sg-A ${PRIORITY.soon}`]);
    S.setState({ tracks: {} });
  });

  it('does not mark it as failed when only raising the priority fails', async () => {
    const { S, touch } = await start(['A']);
    void S.getState().preload('sg-A');
    downloadSuggestion.mockRejectedValueOnce(new Error('busy'));
    touch('A');
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalled());
    expect(S.getState().tracks['sg-A']!.suggestion.failed).toBeFalsy();
    S.setState({ tracks: {} });
  });

  it('does not ask again while the finished download is being stored', async () => {
    const { S, touch } = await start(['A'], ['A']);
    let stored = (_patch: unknown) => {};
    applySuggestionResult.mockReturnValueOnce(new Promise((resolve) => (stored = resolve)));
    h.finished!({ jobId: 'sg-A', ok: true });
    touch('A');
    expect(asked()).toEqual([`sg-A ${PRIORITY.soon}`]);
    stored({ locations: { device: true } });
    await vi.waitFor(() => expect(S.getState().tracks['sg-A']!.locations.device).toBe(true));
    S.setState({ tracks: {} });
  });

  it('waits 10 minutes in a preload, while the player waits 3', async () => {
    vi.useFakeTimers();
    const { S, P } = await start(['A']);
    const gate = await import('../src/player/suggestionGate');
    const preload = S.getState().preload('sg-A');
    const player = gate.waitForSuggestionReady('sg-A', new AbortController().signal);
    let preloaded: string | null = null;
    void preload.then((outcome) => (preloaded = outcome));
    await vi.advanceTimersByTimeAsync(3 * MIN);
    await expect(player).resolves.toBe('timeout');
    expect(preloaded).toBeNull();
    await vi.advanceTimersByTimeAsync(7 * MIN);
    await expect(preload).resolves.toBe('timeout');
    expect(P.getState().currentId).toBe('o0');
    S.setState({ tracks: {} });
  });

  it('cancels only the mix downloads when the network is not allowed', async () => {
    const { S, touch } = await start(['A', 'B', 'C', 'D'], ['A']);
    const waiting = S.getState().preload('sg-B');
    void S.getState().preload('sg-C');
    touch('C');
    S.getState().cancelMixDownloads();
    await expect(waiting).resolves.toBe('cancelled');
    // B only (twice if the phone got the job after the first one): not A (soon) nor C (now).
    const canceled = cancel.mock.calls.map((c) => (c[0] as { jobId: string }).jobId);
    expect(new Set(canceled)).toEqual(new Set(['sg-B']));
    expect(S.getState().tracks['sg-B']!.suggestion.failed).toBeFalsy();
    S.setState({ tracks: {} });
  });

  it('cancels a mix download left from before, and its answer is not a failure', async () => {
    h.pending.queued = ['sg-B'];
    applySuggestionResult.mockResolvedValue({ failed: true });
    const { S } = await start(['B']);
    S.getState().cancelMixDownloads();
    expect(cancel).toHaveBeenCalledWith({ jobId: 'sg-B' });
    h.finished!({ jobId: 'sg-B', ok: false, code: 'canceled' });
    await vi.waitFor(() => expect(applySuggestionResult).toHaveBeenCalled());
    expect(S.getState().tracks['sg-B']!.suggestion.failed).toBeFalsy();
    S.setState({ tracks: {} });
  });

  it('cancels again if the phone got the job after the cancellation', async () => {
    const { S } = await start(['B']);
    let queued = () => {};
    downloadSuggestion.mockReturnValueOnce(
      new Promise<undefined>((resolve) => (queued = () => resolve(undefined))),
    );
    void S.getState().preload('sg-B');
    S.getState().cancelMixDownloads();
    queued();
    await vi.waitFor(() => expect(cancel).toHaveBeenCalledTimes(2));
    S.setState({ tracks: {} });
  });
});
