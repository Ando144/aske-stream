import { create } from 'zustand';
import { t } from '../i18n';
import { loadValue, savePref } from '../lib/storage';
import { nextIndex, orderForDataSaver, previousIndex, withoutTracks } from '../player/queue';
import {
  avoidOpeningWith,
  cycleFor,
  cycleKey,
  LIBRARY_CYCLE_KEY,
  newSeed,
  recordPlayed,
  rememberCycle,
  reseedAll,
  roundOrder,
} from '../player/shuffleCycle';
import { pendingSuggestions } from '../similar/mix';
import { arrangeWithSuggestions } from '../player/reorder';
import { createAudioControls, createListActions } from '../player/actions';
import { initVolume } from '../player/gain';
import { normalizeFor, watchNormalizePref } from '../player/normalizer';
import { attachAudioEvents } from '../player/audioEvents';
import { attachCrossfade } from '../player/crossfadeTail';
import { linkPlayerToLibrary } from '../player/libraryLinks';
import { createMediaSession } from '../player/mediaSession';
import type { CursorMove } from '../player/playable';
import { availableOffline, findTarget, sourceFor } from '../player/target';
import { suggestionStatus, waitForSuggestionReady } from '../player/suggestionGate';
import {
  radioNeedsStart,
  startRadio as startRadioEngine,
  stationAt,
  type RadioDeps,
} from '../player/radioEngine';
import { audio, pauseAudio, resetSource, rt, userPause } from '../player/runtime';
import { playOrReload } from '../player/resume';
import { attachInterruption, playingKey } from '../player/interruption';
import { attachStallRecovery } from '../player/stallRecovery';
import type { PlayContext, PlayerState, RadioItem, SavedPlayer } from '../player/types';
import { AskeNative } from '../native/askeNative';
import { isNative } from '../native/platform';
import { canUseNetwork } from './connectivity';
import { mainLibraryIds } from '../lib/mainLibrary';
import { findTrack } from '../lib/trackLookup';
import { useLibrary } from './library';
import { useOffline } from './offline';
import { resumePosition, usePodcasts } from './podcasts';
import { usePrefs } from './prefs';
import { toast } from './ui';
import { mayRotateOfflineNow } from '../lib/power';
import { createRunThrottle } from '../offline/runThrottle';

export type { PlayContext, RadioItem };

/**
 * Playback engine + state.
 *
 * One <audio> element lives for the whole app session. Using a plain media
 * element (no Web Audio graph) is what keeps audio alive in the background on
 * mobile and gives lock-screen controls through the Media Session API.
 * The element has no Web Audio graph: loudness is measured on a copy of the file,
 * and the result only scales audio.volume (see player/gain.ts).
 *
 * Two lists, like a real music app:
 *  - `queue`   — songs the user explicitly queued ("Add to queue", swipe).
 *                They always play first and are consumed as they play.
 *  - `context` — the list you pressed play on (library, playlist…), possibly
 *                shuffled; `index` is the position of the current/last song.
 */

const RUN_MIN_GAP_MS = 10 * 60 * 1000;
/** Offline rotation after loading a song, at most every 10 min; in the background only if cheap. */
const scheduleRunThrottled = createRunThrottle({
  minGapMs: RUN_MIN_GAP_MS,
  mayRun: () => mayRotateOfflineNow(usePlayer.getState().isPlaying),
  run: () => useOffline.getState().scheduleRun(5000),
});

const saved = loadValue<SavedPlayer | null>('player-v2', null);
const savedVolume = loadValue<{ volume: number; muted: boolean }>('volume', {
  volume: 1,
  muted: false,
});
initVolume(savedVolume.volume);
watchNormalizePref();
audio.muted = savedVolume.muted;

const isPodcast = (id: string | null) => findTrack(id)?.kind === 'podcast';

const stillLoading = () =>
  useLibrary.getState().loaded === false || useOffline.getState().ready === false;

/** null when nothing has to be awaited, so a normal load stays synchronous. */
function waitForLibrary(timeoutMs: number): Promise<void> | null {
  if (!stillLoading()) return null;
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      unsubscribeLibrary();
      unsubscribeOffline();
      resolve();
    };
    const check = () => {
      if (!stillLoading()) done();
    };
    const timer = setTimeout(done, timeoutMs);
    const unsubscribeLibrary = useLibrary.subscribe(check);
    const unsubscribeOffline = useOffline.subscribe(check);
  });
}

const LIBRARY_WAIT_MS = 8000;
const POSITION_SAVE_MS = 2000;

const revoke = (src: string | null | undefined) => {
  if (src?.startsWith('blob:')) URL.revokeObjectURL(src);
};

/** New cursor and queue after skipping `s.currentId`; a skipped queued song keeps its place. */
function skippedTo(s: PlayerState, move: CursorMove, takenAt?: number): Partial<PlayerState> {
  const queue = [...s.queue];
  if (takenAt !== undefined && s.currentId) queue.splice(takenAt, 0, s.currentId);
  if (move.fromQueue) queue.splice(queue.indexOf(move.currentId!), 1);
  return { currentId: move.currentId, index: move.index, fromQueue: move.fromQueue, queue };
}

type CursorSnapshot = Pick<
  PlayerState,
  'currentId' | 'index' | 'fromQueue' | 'queue' | 'context' | 'position'
>;

interface LoadOptions {
  /** Cursor to go back to if nothing can play. */
  before?: CursorSnapshot;
  /** Queue position the requested song was taken from. */
  takenAt?: number;
  skipCurrent?: boolean;
  /** "Make it sound": a play() that fails is retried and reported, not just dropped. */
  retryPlay?: boolean;
}

function currentPosition(s: PlayerState): number {
  if (rt.loadedId !== s.currentId) return s.position;
  return rt.pendingSeek ?? (audio.currentTime || s.position);
}

function savePosition(s: PlayerState): void {
  if (s.mode !== 'track' || !s.currentId) return;
  savePref('player-pos', { id: s.currentId, at: currentPosition(s) });
}

function restoredPosition(): number {
  const pos = loadValue<{ id: string; at: number } | null>('player-pos', null);
  if (pos && saved?.currentId && pos.id === saved.currentId) return pos.at;
  return saved?.position ?? 0;
}

const savingData = () => usePrefs.getState().dataSaver && navigator.onLine;

const librarySongIds = () => {
  const { tracks, playlists } = useLibrary.getState();
  return mainLibraryIds(Object.keys(tracks), tracks, playlists ?? []);
};

/** Engine internals the media-element listeners below need to call. */
const engine = {
  advance: (_auto: boolean): void => undefined,
  persist: (): void => undefined,
  forgetTracks: (_removed: Set<string>): void => undefined,
  reloadCurrent: (): Promise<void> => Promise.resolve(),
  skip: (): void => undefined,
  savePosition: (): void => undefined,
  retryRadio: (): boolean => false,
};

export const usePlayer = create<PlayerState>((set, get) => {
  /** Cancels the wait for a suggestion that is being prepared (any other load or action). */
  let waiting: AbortController | null = null;
  /** Whether to start playing when the suggestion being prepared is ready. */
  let playWhenReady = false;

  function cancelWait() {
    rt.cancelCut(); // every load starts here
    waiting?.abort();
    waiting = null;
    if (get().preparingId) set({ preparingId: null, buffering: false });
  }

  const radioDeps: RadioDeps = { set, updateMediaSession: () => updateMediaSession() };

  function persist() {
    const s = get();
    if (s.mode === 'radio') return;
    savePref('player-v2', {
      currentId: s.currentId,
      fromQueue: s.fromQueue,
      queue: s.queue,
      context: s.context,
      original: s.original,
      index: s.index,
      shuffle: s.contextShuffled,
      repeat: s.repeat,
      position: currentPosition(s),
      contextInfo: s.contextInfo,
      shuffleCycles: s.shuffleCycles,
      suggested: s.suggested,
      similarOn: s.similarOn,
    } satisfies SavedPlayer);
    savePosition(s);
  }

  function snapshot(): CursorSnapshot {
    const { currentId, index, fromQueue, queue, context, position } = get();
    return { currentId, index, fromQueue, queue, context, position };
  }

  /** Remembers that `id` was heard in the shuffle cycle of the current list. */
  function recordShufflePlay(id: string) {
    const s = get();
    const key = cycleKey(s.contextInfo);
    const now = Date.now();
    // A filtered library list must not end the round of the whole library.
    const roundIds = key === LIBRARY_CYCLE_KEY ? librarySongIds() : s.original;
    const cycle = recordPlayed(cycleFor(s.shuffleCycles, key, now), id, roundIds);
    set({ shuffleCycles: rememberCycle(s.shuffleCycles, cycle, now) });
  }

  /** The round of a list, created (with its seed) the first time it is needed. */
  function seededCycle(ctx: PlayContext | null) {
    const now = Date.now();
    const stored = cycleFor(get().shuffleCycles, cycleKey(ctx), now);
    const cycle = { ...stored, seed: stored.seed ?? newSeed() };
    set({ shuffleCycles: rememberCycle(get().shuffleCycles, cycle, now) });
    return cycle;
  }

  /** Fixed order of the round; with data saver, unheard offline songs go before streamed ones. */
  function shuffledOrder(ids: string[], firstId: string | null, ctx: PlayContext | null) {
    const cycle = seededCycle(ctx);
    const played = new Set(cycle.played);
    let order = roundOrder(ids, firstId, played, cycle.seed);
    if (savingData()) {
      const head = order[0] === firstId ? 1 : 0;
      const unheard = order.slice(head).filter((id) => !played.has(id));
      order = [
        ...order.slice(0, head),
        ...orderForDataSaver(unheard, availableOffline, false),
        ...order.slice(head + unheard.length),
      ];
    }
    // After a finished round, the song that has just played must not open the list.
    const mayRepeat = !firstId && (!played.size || played.has(order[0]!));
    return mayRepeat ? avoidOpeningWith(order, get().currentId) : order;
  }

  /** Sorts the playing list by its round, keeping the song at the cursor first. */
  function reorderFromCursor() {
    const arranged = arrangeWithSuggestions(get(), (anchor) => {
      const context = shuffledOrder(get().original, anchor, get().contextInfo);
      return { context, index: anchor ? Math.max(0, context.indexOf(anchor)) : 0 };
    });
    set({ ...arranged, contextShuffled: true });
  }

  /** Back to the original order, keeping the pending suggestions. */
  function restoreOriginal() {
    const arranged = arrangeWithSuggestions(get(), (anchor) => ({
      context: [...get().original],
      index: anchor ? Math.max(0, get().original.indexOf(anchor)) : 0,
    }));
    set({ ...arranged, contextShuffled: false });
  }

  /** persist() saves nothing in radio mode, so there only the rounds are patched. */
  function persistRounds() {
    if (get().mode !== 'radio') return persist();
    const stored = loadValue<SavedPlayer | null>('player-v2', null);
    if (stored) savePref('player-v2', { ...stored, shuffleCycles: get().shuffleCycles });
  }

  function nothingToPlay(before?: CursorSnapshot) {
    pauseAudio();
    rt.broken = true;
    set({ ...before, isPlaying: false, buffering: false });
    setPlaybackState('paused');
    persist();
    toast(t(canUseNetwork() ? 'playback.nothingPlayable' : 'playback.nothingOffline'), 'error');
  }

  function commitSkip(move: CursorMove, takenAt?: number) {
    const skipped = get().currentId;
    const title = (skipped && findTrack(skipped)?.title) || '';
    set({ ...skippedTo(get(), move, takenAt), position: 0 });
    toast(
      t(canUseNetwork() ? 'playback.skippedUnavailable' : 'playback.skippedOffline', { title }),
    );
  }

  function startSource(src: string, startAt: number) {
    resetSource();
    if (src.startsWith('blob:')) rt.objectUrl = src;
    rt.listenedMarked = false;
    const id = get().currentId!;
    if (get().contextShuffled && !get().fromQueue) recordShufflePlay(id);
    const podcast = isPodcast(id);
    if (podcast && startAt === 0) startAt = resumePosition(id);
    rt.pendingSeek = startAt > 0 ? startAt : null;
    rt.reloading = false;
    rt.broken = false;
    rt.loadedId = id;
    const rate = podcast ? usePodcasts.getState().rate : 1;
    set({ mode: 'track', station: null, position: startAt, duration: 0, rate });
    audio.src = src;
    audio.playbackRate = rate;
    audio.defaultPlaybackRate = rate;
    void normalizeFor(id, src, podcast);
    updateMediaSession();
    persist();
    scheduleRunThrottled();
  }

  /** Stops the previous song, waits for the suggestion's download, then plays it or moves on. */
  async function prepareSuggestion(seq: number, id: string, autoplay: boolean): Promise<void> {
    pauseAudio();
    resetSource();
    rt.loadedId = null;
    playWhenReady = autoplay;
    waiting = new AbortController();
    set({ preparingId: id, buffering: true, isPlaying: autoplay, position: 0, duration: 0 });
    updateMediaSession();
    setPlaybackState(autoplay ? 'playing' : 'paused');
    const outcome = await waitForSuggestionReady(id, waiting.signal);
    if (seq !== rt.loadSeq) return;
    waiting = null;
    set({ preparingId: null, buffering: false });
    if (outcome === 'cancelled') return;
    if (outcome !== 'ready') {
      toast(t('similar.couldNotPrepare', { title: findTrack(id)?.title ?? '' }), 'error');
      return loadCurrent(playWhenReady, 0, { skipCurrent: true });
    }
    await playPrepared(seq, id);
  }

  async function playPrepared(seq: number, id: string) {
    const src = await sourceFor(id);
    if (seq !== rt.loadSeq) return revoke(src);
    if (!src) return loadCurrent(playWhenReady, 0, { skipCurrent: true });
    startSource(src, 0);
    if (playWhenReady) playLoaded();
    else set({ isPlaying: false });
  }

  /** Loads `currentId`; if it cannot play, moves on to the next playable song. */
  async function loadCurrent(
    autoplay: boolean,
    startAt = 0,
    opts: LoadOptions = {},
  ): Promise<void> {
    cancelWait();
    const seq = ++rt.loadSeq;
    const pauseSeq = rt.userPauseSeq;
    const loading = waitForLibrary(LIBRARY_WAIT_MS);
    if (loading) await loading;
    if (seq !== rt.loadSeq) return;
    const cursor = get();
    const target = await findTarget(cursor, !!opts.skipCurrent);
    if (seq !== rt.loadSeq) return revoke(target && 'src' in target ? target.src : null);
    if (!target) return nothingToPlay(opts.before);
    if (target.move !== cursor) {
      commitSkip(target.move, opts.takenAt);
      startAt = 0;
    }
    if ('waitFor' in target) {
      const userPaused = rt.userPauseSeq !== pauseSeq;
      return prepareSuggestion(seq, target.waitFor, autoplay && !userPaused);
    }
    startSource(target.src, startAt);
    if (!autoplay) return;
    // The user paused while the source was being resolved: leave the song loaded but silent.
    if (rt.userPauseSeq !== pauseSeq) set({ isPlaying: false });
    else if (opts.retryPlay) playLoaded();
    else audio.play().catch(() => set({ isPlaying: false }));
  }

  function skipToPlayable(reason: 'while-playing' | 'while-paused') {
    if (get().mode !== 'track' || !get().currentId) return;
    void loadCurrent(reason === 'while-playing', 0, { skipCurrent: true });
  }

  /**
   * Reloads the current song at the same second (stall recovery); skips it if it has no source.
   * `forcePlay` plays it whatever it was doing and rejects if it cannot sound.
   */
  async function reloadCurrent(forcePlay = false): Promise<void> {
    const { currentId: id, mode } = get();
    if (mode !== 'track' || !id) return;
    const at = rt.pendingSeek ?? audio.currentTime;
    const wasPlaying = forcePlay || get().isPlaying || !audio.paused;
    if (get().preparingId === id) return;
    cancelWait();
    const seq = ++rt.loadSeq;
    const pauseSeq = rt.userPauseSeq;
    const src = await sourceFor(id);
    if (seq !== rt.loadSeq || get().currentId !== id) return revoke(src);
    if (!src && suggestionStatus(id) === 'pending') return void loadCurrent(wasPlaying, 0);
    if (!src) return skipToPlayable(wasPlaying ? 'while-playing' : 'while-paused');
    resetSource();
    if (src.startsWith('blob:')) rt.objectUrl = src;
    rt.pendingSeek = at > 0 ? at : null;
    rt.reloading = true;
    rt.loadedId = id;
    audio.src = src;
    audio.playbackRate = audio.defaultPlaybackRate = get().rate;
    if (!wasPlaying || rt.userPauseSeq !== pauseSeq) return;
    const played = audio.play();
    return forcePlay ? played : played.catch(() => undefined);
  }

  /** Plays the loaded song; a failure reloads it once before telling the user. */
  function playLoaded() {
    void playOrReload({
      play: () => audio.play(),
      reload: () => reloadCurrent(true),
      loadSeq: () => rt.loadSeq,
      userPauseSeq: () => rt.userPauseSeq,
      elementFailed: () => !!audio.error,
      giveUp: () => {
        set({ isPlaying: false, buffering: false });
        setPlaybackState('paused');
        toast(t('toast.playbackError'), 'error');
      },
    });
  }

  /**
   * Moves the cursor to the next song without loading it.
   * Returns false at the end of everything (repeat off).
   */
  function step(userAction: boolean): boolean {
    const s = get();
    if (s.queue.length) {
      set({ currentId: s.queue[0]!, queue: s.queue.slice(1), fromQueue: true, position: 0 });
      return true;
    }
    const mode = s.repeat === 'off' && userAction ? 'off' : s.repeat;
    const ni = nextIndex(s.context.length, s.index, mode);
    if (ni === null) return false;
    if (ni === 0 && s.contextShuffled && s.context.length > 1) {
      const context = shuffledOrder(s.original, null, s.contextInfo);
      set({
        context,
        index: 0,
        currentId: context[0]!,
        fromQueue: false,
        position: 0,
        suggested: [],
      });
      return true;
    }
    set({ index: ni, currentId: s.context[ni]!, fromQueue: false, position: 0 });
    return true;
  }

  /** Empties `suggested`; warns the user if some were still waiting in the list. */
  function dropSuggestions(): Pick<PlayerState, 'suggested' | 'similarOn'> {
    const s = get();
    if (pendingSuggestions(s.context, s.index, s.suggested).length) toast(t('similar.removed'));
    return { suggested: [], similarOn: false };
  }

  /** Pause or resume while a suggestion is being prepared: only the intent changes. */
  function togglePrepared(play = !playWhenReady) {
    playWhenReady = play;
    set({ isPlaying: play });
    setPlaybackState(play ? 'playing' : 'paused');
  }

  const startRadio = (item: RadioItem, forceUrl?: string) => {
    cancelWait();
    return startRadioEngine(item, radioDeps, forceUrl);
  };

  function advance(auto: boolean) {
    const s = get();
    if (s.mode === 'radio') {
      const next = stationAt(s.stationList, s.station?.key, 1);
      if (next) void startRadio(next);
      return;
    }
    if (s.mode !== 'track') return;
    const before = snapshot();
    if (!step(!auto)) {
      if (auto) {
        pauseAudio();
        audio.currentTime = 0;
        set({ isPlaying: false, position: 0 });
      }
      return;
    }
    persist();
    void loadCurrent(true, 0, { before, takenAt: before.queue.length ? 0 : undefined });
  }

  /** Removes deleted songs from playback; if the current one went, moves on or stops. */
  function forgetTracks(removed: Set<string>) {
    const s = get();
    const { currentRemoved, ...lists } = withoutTracks(s, removed);
    set(lists);
    if (currentRemoved && s.mode === 'track') {
      const wasPlaying = s.isPlaying;
      const takenAt = lists.queue.length ? 0 : undefined;
      if (step(false)) {
        void loadCurrent(wasPlaying, 0, { takenAt });
      } else {
        cancelWait();
        rt.loadSeq++;
        pauseAudio();
        resetSource();
        set({ mode: 'idle', currentId: null, isPlaying: false });
        setPlaybackState('paused');
      }
    }
    persist();
  }

  engine.advance = advance;
  engine.persist = persist;
  engine.forgetTracks = forgetTracks;
  engine.reloadCurrent = reloadCurrent;
  engine.skip = () => skipToPlayable('while-playing');
  engine.savePosition = () => savePosition(get());
  engine.retryRadio = () => {
    const st = get().station;
    if (!st || !rt.triedHttpsUpgrade) return false;
    void startRadio(st, st.streamUrl);
    return true;
  };

  return {
    mode: saved?.currentId ? 'track' : 'idle',
    currentId: saved?.currentId ?? null,
    fromQueue: saved?.fromQueue ?? false,
    queue: saved?.queue ?? [],
    context: saved?.context ?? [],
    original: saved?.original ?? saved?.context ?? [],
    index: saved?.index ?? 0,
    contextInfo: saved?.contextInfo ?? null,
    shuffleCycles: saved?.shuffleCycles ?? {},
    suggested: saved?.suggested ?? [],
    similarOn: saved?.similarOn ?? false,
    preparingId: null,
    shuffle: loadValue<boolean>('shuffle', saved?.shuffle ?? false),
    contextShuffled: saved?.shuffle ?? false,
    repeat: saved?.repeat ?? 'off',
    isPlaying: false,
    buffering: false,
    position: restoredPosition(),
    duration: 0,
    volume: savedVolume.volume,
    muted: savedVolume.muted,
    rate: 1,
    station: null,
    stationList: [],

    playTracks(ids, startId = null, opts = {}) {
      if (!ids.length) return;
      const shuffle = opts.shuffle ?? (get().shuffle && !opts.context?.fixedOrder);
      let context: string[];
      if (shuffle) {
        context = shuffledOrder(ids, startId, opts.context ?? null);
      } else if (!startId && savingData()) {
        context = orderForDataSaver(ids, availableOffline, false);
      } else {
        context = [...ids];
      }
      const index = startId ? Math.max(0, context.indexOf(startId)) : 0;
      rt.consecutiveErrors = 0;
      set({
        ...dropSuggestions(),
        context,
        original: [...ids],
        index,
        currentId: context[index]!,
        fromQueue: false,
        position: 0,
        contextShuffled: shuffle,
        contextInfo: opts.context ?? null,
        mode: 'track',
      });
      void loadCurrent(true);
    },

    playAt(contextIndex) {
      const id = get().context[contextIndex];
      if (!id) return;
      const before = snapshot();
      set({ index: contextIndex, currentId: id, fromQueue: false, position: 0 });
      persist();
      void loadCurrent(true, 0, { before });
    },

    playFromQueue(queueIndex) {
      const before = snapshot();
      const queue = [...get().queue];
      const [id] = queue.splice(queueIndex, 1);
      if (!id) return;
      set({ queue, currentId: id, fromQueue: true, mode: 'track', position: 0 });
      persist();
      void loadCurrent(true, 0, { before, takenAt: queueIndex });
    },

    togglePlay() {
      const s = get();
      if (s.preparingId) return togglePrepared();
      const dead = s.mode === 'radio' ? !s.isPlaying : !audio.src || rt.broken;
      if (!dead && !audio.error && !audio.paused && s.mode !== 'idle') return userPause();
      s.resume();
    },

    resume() {
      const s = get();
      if (s.mode === 'idle') return;
      if (s.preparingId) return togglePrepared(true);
      if (s.mode === 'track' && (!audio.src || rt.broken || audio.error)) {
        void loadCurrent(true, s.position, { retryPlay: true });
        return;
      }
      if (s.mode === 'radio' && s.station) {
        if (radioNeedsStart(s.isPlaying)) void startRadio(s.station);
      } else if (audio.paused) playLoaded();
    },

    pause() {
      if (get().preparingId) return togglePrepared(false);
      userPause();
    },
    next: () => advance(false),

    previous(opts?: { skipRestart?: boolean }) {
      const s = get();
      if (s.mode === 'radio') {
        const prev = stationAt(s.stationList, s.station?.key, -1);
        if (prev) void startRadio(prev);
        return;
      }
      const restart = !opts?.skipRestart && audio.currentTime > 3;
      if (restart || !s.context.length) {
        audio.currentTime = 0;
        return;
      }
      // From a queued song, "previous" returns to where the list was.
      const index = s.fromQueue ? s.index : previousIndex(s.context.length, s.index, s.repeat);
      const before = snapshot();
      set({ index, currentId: s.context[index]!, fromQueue: false, position: 0 });
      persist();
      void loadCurrent(true, 0, { before });
    },

    ...createAudioControls(get, set, isPodcast, (rate) => usePodcasts.getState().setRate(rate)),

    toggleShuffle() {
      const s = get();
      const shuffle = !s.shuffle;
      set({ shuffle });
      // Own key: remembered even in radio mode, where persist() saves nothing.
      savePref('shuffle', shuffle);
      if (s.mode !== 'track' || s.contextInfo?.fixedOrder || s.contextShuffled === shuffle) return;
      if (shuffle) {
        reorderFromCursor();
      } else {
        restoreOriginal();
      }
      persist();
    },

    reshuffle() {
      set({ shuffleCycles: reseedAll(get().shuffleCycles) });
      if (get().mode === 'track' && get().contextShuffled) reorderFromCursor();
      persistRounds();
      toast(t('toast.reshuffled'));
    },

    ...createListActions(get, set, persist),
    setUpcoming(upcoming, suggested) {
      const s = get();
      const placed = new Set(upcoming);
      set({
        context: [...s.context.slice(0, s.index + 1), ...upcoming],
        suggested: suggested.filter((id) => placed.has(id)),
        similarOn: true,
      });
      persist();
    },

    stopSimilar() {
      const { context, index, suggested } = get();
      const marked = new Set(suggested);
      const kept = context.filter((id, i) => i <= index || !marked.has(id));
      const played = new Set(context.slice(0, index + 1));
      set({ context: kept, suggested: suggested.filter((id) => played.has(id)), similarOn: false });
      persist();
    },

    playStation(station, list) {
      persist();
      set({ ...dropSuggestions(), stationList: list ?? [station] });
      void startRadio(station);
    },
  };
});

/* ---------- Media Session (lock screen & notification controls) ---------- */

const {
  keepAwake,
  renewAwake,
  setPlaybackState,
  updatePositionState,
  updateMediaSession,
  setStalled,
  setRetryHandler,
} = createMediaSession(audio, () => usePlayer.getState());

/* ---------- Stall recovery (silent retries; gives up by pausing) ---------- */

const stallWatchdog = attachStallRecovery(audio, {
  mode: () => usePlayer.getState().mode,
  currentId: () => usePlayer.getState().currentId,
  reloadCurrent: () => void engine.reloadCurrent(),
  localCopy: availableOffline,
  skip: () => engine.skip(),
  onGiveUp: () => {
    rt.broken = true;
    usePlayer.setState({ buffering: false });
    engine.skip();
  },
  setStalled,
  setRetryHandler,
});

/* ---------- Another app cutting the music: carry on when it stops (Android) ---------- */

rt.cancelCut = attachInterruption({
  enabled: isNative,
  audio,
  ownPause: () => rt.ownPause,
  loadSeq: () => rt.loadSeq,
  userPauseSeq: () => rt.userPauseSeq,
  playingKey: () => playingKey(usePlayer.getState()),
  resume: () => usePlayer.getState().resume(),
  pause: () => usePlayer.getState().pause(),
  native: AskeNative,
});

/* ---------- Media element events and library links ---------- */

attachAudioEvents({
  store: usePlayer,
  isPodcast,
  advance: (auto) => engine.advance(auto),
  persist: () => engine.persist(),
  retryRadio: () => engine.retryRadio(),
  retryStalledNow: () => stallWatchdog.retryNow(),
  keepAwake,
  setPlaybackState,
  updatePositionState,
});
attachCrossfade({
  store: usePlayer,
  isPodcast,
  advance: (auto) => engine.advance(auto),
});
linkPlayerToLibrary({
  store: usePlayer,
  forgetTracks: (removed) => engine.forgetTracks(removed),
  persist: () => engine.persist(),
});

window.addEventListener('pagehide', () => engine.persist());
if (typeof document !== 'undefined') {
  // Android does not always fire `pagehide` before killing the app.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') engine.savePosition();
  });
}
setInterval(() => {
  if (!audio.paused) engine.savePosition();
}, POSITION_SAVE_MS);
setInterval(() => {
  if (audio.paused) return;
  engine.persist();
  renewAwake();
}, 15_000);

/** For the UI: the track currently loaded in the player. */
export function useCurrentTrackId(): string | null {
  return usePlayer((s) => (s.mode === 'track' ? s.currentId : null));
}
