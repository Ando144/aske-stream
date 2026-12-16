import { normalizeText } from '@aske/shared/spotify/text';
import type { SourcePlaylist, SourceTrack, TrackOutcome } from '@aske/shared/spotify/types';
import { create, type StoreApi, type UseBoundStore } from 'zustand';
import { t, useI18n } from '../i18n';
import { isNative } from '../native/platform';
import { kvGet, kvSet } from '../offline/db';
import { ensureLibrary, finishImport, forgetOriginSafely, playlistExists } from '../spotify/finish';
import { pendingReview } from '../spotify/jobs';
import { loadOrigins, onlyNewTracks, type PlaylistOrigin } from '../spotify/origins';
import { libraryIndexNow, phoneSearch, runMatching } from '../spotify/runner';
import { readSpotifyLink, type ReadPlaylist } from '../spotify/source';
import { toast } from './ui';

export type ImportStatus = 'waiting' | 'searching' | 'review' | 'saving' | 'done' | 'failed';

export interface ImportSummary {
  fromLibrary: number;
  queued: number;
  skipped: number;
  overflow: number;
  /** Includes failed searches. */
  missing: SourceTrack[];
  /** Positions in `missing` of the songs whose search could not run (no network, blocked). */
  failed: number[];
}

export interface ImportJob {
  id: string;
  source: SourcePlaylist;
  maybeTruncated: boolean;
  /** playlistId for "bring the new ones". */
  refreshOf: string | null;
  status: ImportStatus;
  /** Same length as source.tracks. */
  outcomes: (TrackOutcome | null)[];
  playlistId: string | null;
  summary: ImportSummary | null;
  /** Songs the user unchecked before importing; jobs saved by older versions have none. */
  skippedKeys?: string[];
}

interface SpotifyImportState {
  jobs: ImportJob[];
  /** Playlists with a saved origin (for the menu). */
  originIds: string[];
  /** playlistId waiting for a new file. */
  refreshTarget: string | null;
  add(items: ReadPlaylist[], opts?: { refreshOf?: string; skippedKeys?: string[] }): Promise<void>;
  resume(): Promise<void>;
  choose(jobId: string, index: number, videoId: string | null): void;
  confirmReview(jobId: string): Promise<void>;
  cancel(jobId: string): void;
  dismiss(jobId: string): void;
  /** Searches again the songs whose search failed, keeping the job's playlist. */
  retrySearch(jobId: string): void;
  refreshPlaylist(
    playlistId: string,
  ): Promise<'started' | 'needs_file' | 'unknown' | 'nothing_new'>;
  setRefreshTarget(playlistId: string | null): void;
}

type Set_ = StoreApi<SpotifyImportState>['setState'];
type Get = StoreApi<SpotifyImportState>['getState'];

const KEY = 'spotify-import-v1';
const SEARCH_PERSIST_MS = 2000;

function newJob(
  item: ReadPlaylist,
  refreshOf: string | null,
  skippedKeys: string[] = [],
): ImportJob {
  return {
    ...(skippedKeys.length ? { skippedKeys } : {}),
    id: crypto.randomUUID(),
    source: item.playlist,
    maybeTruncated: item.maybeTruncated,
    refreshOf,
    status: 'waiting',
    outcomes: item.playlist.tracks.map(() => null),
    playlistId: null,
    summary: null,
  };
}

function createJobState(set: Set_, get: Get) {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const persistNow = () => {
    clearTimeout(timer);
    timer = undefined;
    return kvSet(KEY, { jobs: get().jobs });
  };
  const persist = () => {
    persistNow().catch((err) => console.warn('Could not save the Spotify import state', err));
  };
  const find = (id: string) => get().jobs.find((j) => j.id === id);
  const patch = (id: string, change: Partial<ImportJob>) =>
    set({ jobs: get().jobs.map((j) => (j.id === id ? { ...j, ...change } : j)) });

  return {
    find,
    persist,
    persistNow,
    patch,
    setStatus(id: string, status: ImportStatus) {
      patch(id, { status });
      persist();
    },
    record(id: string, index: number, outcome: TrackOutcome) {
      const job = find(id);
      if (!job) return;
      patch(id, { outcomes: job.outcomes.map((o, i) => (i === index ? outcome : o)) });
      timer ??= setTimeout(persist, SEARCH_PERSIST_MS);
    },
    fail(id: string, err: unknown) {
      console.error('Spotify import failed', err);
      toast(t('dl.err.generic'), 'error');
      patch(id, { status: 'failed' });
      persist();
    },
  };
}

type JobState = ReturnType<typeof createJobState>;

function createQueue(get: Get, state: JobState) {
  let running: { id: string; control: AbortController } | null = null;
  let saves: Promise<void> = Promise.resolve();

  async function finish(id: string): Promise<void> {
    const job = state.find(id);
    if (job?.status !== 'saving') return;
    try {
      const summary = await finishImport(job, async (playlistId) => {
        state.patch(id, { playlistId });
        await state.persistNow();
      });
      state.patch(id, { status: 'done', summary });
      state.persist();
    } catch (err) {
      state.fail(id, err);
    }
    await refreshOriginIds();
  }

  /** Saves run one at a time: two at once could pick the same playlist name. */
  function save(id: string): Promise<void> {
    saves = saves.then(() => finish(id));
    return saves;
  }

  async function refreshOriginIds(): Promise<void> {
    try {
      useSpotifyImport.setState({ originIds: Object.keys(await loadOrigins()) });
    } catch (err) {
      console.warn('Could not read the origins of imported playlists', err);
    }
  }

  async function search(job: ImportJob, signal: AbortSignal): Promise<void> {
    await ensureLibrary();
    await runMatching(
      job.source.tracks,
      job.outcomes,
      { search: phoneSearch(useI18n.getState().language), library: libraryIndexNow() },
      { signal, onOutcome: (index, outcome) => state.record(job.id, index, outcome) },
    );
    const searched = state.find(job.id);
    if (signal.aborted || !searched) return;
    const needsReview = pendingReview(searched).length > 0;
    state.setStatus(job.id, needsReview ? 'review' : 'saving');
    if (!needsReview) void save(job.id);
  }

  function pump(): void {
    if (running) return;
    const job = get().jobs.find((j) => j.status === 'waiting');
    if (!job) return;
    const control = new AbortController();
    running = { id: job.id, control };
    state.setStatus(job.id, 'searching');
    void search(job, control.signal)
      .catch((err) => {
        if (!control.signal.aborted) state.fail(job.id, err);
      })
      .finally(() => {
        running = null;
        pump();
      });
  }

  return {
    pump,
    save,
    refreshOriginIds,
    abort(id: string) {
      if (running?.id === id) running.control.abort();
    },
  };
}

type Queue = ReturnType<typeof createQueue>;

function createLoader(set: Set_, get: Get, queue: Queue) {
  let loading: Promise<void> | null = null;

  async function load(): Promise<void> {
    const stored = (await kvGet<{ jobs: ImportJob[] }>(KEY))?.jobs ?? [];
    const jobs = stored.map((j) =>
      j.status === 'searching' ? { ...j, status: 'waiting' as const } : j,
    );
    set({ jobs: [...jobs, ...get().jobs] });
    await queue.refreshOriginIds();
    for (const j of jobs) if (j.status === 'saving') void queue.save(j.id);
  }

  return () => {
    loading ??= load().catch((err) => {
      loading = null;
      throw err;
    });
    return loading;
  };
}

/** The part of a re-read source that belongs to the playlist being refreshed. */
function itemFor(items: ReadPlaylist[], origin: PlaylistOrigin | undefined): ReadPlaylist[] {
  const name = origin && normalizeText(origin.sourceName);
  const match = items.find((i) => normalizeText(i.playlist.name) === name) ?? items[0];
  return match ? [match] : [];
}

async function jobsFor(
  items: ReadPlaylist[],
  refreshOf: string | null,
  skippedKeys?: string[],
): Promise<ImportJob[]> {
  if (!refreshOf) return items.map((item) => newJob(item, null, skippedKeys));
  await ensureLibrary();
  if (!playlistExists(refreshOf)) {
    await forgetOriginSafely(refreshOf);
    return items.map((item) => newJob(item, null, skippedKeys));
  }
  const origin = (await loadOrigins())[refreshOf];
  return itemFor(items, origin)
    .map((item) => (origin ? { ...item, playlist: onlyNewTracks(item.playlist, origin) } : item))
    .filter((item) => item.playlist.tracks.length > 0)
    .map((item) => newJob(item, refreshOf, skippedKeys));
}

function createJobActions(
  set: Set_,
  get: Get,
  state: JobState,
  queue: Queue,
): Pick<SpotifyImportState, 'choose' | 'confirmReview' | 'cancel' | 'dismiss' | 'retrySearch'> {
  const remove = (jobId: string) => {
    set({ jobs: get().jobs.filter((j) => j.id !== jobId) });
    state.persist();
  };
  return {
    choose(jobId, index, videoId) {
      const job = state.find(jobId);
      const outcome = job?.outcomes[index];
      if (job?.status !== 'review' || outcome?.kind !== 'doubtful') return;
      if (videoId !== null && !outcome.candidates.some((c) => c.videoId === videoId)) return;
      const outcomes = job.outcomes.map((o, i) =>
        i === index ? { ...outcome, choice: videoId } : o,
      );
      state.patch(jobId, { outcomes });
      state.persist();
    },

    async confirmReview(jobId) {
      if (state.find(jobId)?.status !== 'review') return;
      state.setStatus(jobId, 'saving');
      await queue.save(jobId);
    },

    cancel(jobId) {
      // A save cannot be undone halfway: it runs to the end.
      if (state.find(jobId)?.status === 'saving') return;
      queue.abort(jobId);
      remove(jobId);
    },

    dismiss(jobId) {
      const status = state.find(jobId)?.status;
      if (status === 'done' || status === 'failed') remove(jobId);
    },

    retrySearch(jobId) {
      const job = state.find(jobId);
      if (job?.status !== 'done' && job?.status !== 'failed') return;
      const outcomes = job.outcomes.map((o) => (o?.kind === 'missing' && o.failed ? null : o));
      if (!outcomes.includes(null)) return;
      state.patch(jobId, { outcomes, summary: null });
      state.setStatus(jobId, 'waiting');
      queue.pump();
    },
  };
}

export const useSpotifyImport: UseBoundStore<StoreApi<SpotifyImportState>> =
  create<SpotifyImportState>((set, get) => {
    const state = createJobState(set, get);
    const queue = createQueue(get, state);
    const load = createLoader(set, get, queue);

    /** Returns how many jobs were created. */
    const start = async (
      items: ReadPlaylist[],
      refreshOf: string | null,
      skippedKeys?: string[],
    ): Promise<number> => {
      // Stored jobs first: persisting before they are read would overwrite them.
      await load();
      const jobs = await jobsFor(items, refreshOf, skippedKeys);
      if (refreshOf) {
        set({ refreshTarget: null });
        await queue.refreshOriginIds();
      }
      if (!jobs.length) return 0;
      set({ jobs: [...get().jobs, ...jobs] });
      state.persist();
      queue.pump();
      return jobs.length;
    };

    return {
      jobs: [],
      originIds: [],
      refreshTarget: null,

      async add(items, opts) {
        if (!isNative) return;
        await start(items, opts?.refreshOf ?? null, opts?.skippedKeys);
      },

      async resume() {
        if (!isNative) return;
        await load();
        queue.pump();
      },

      ...createJobActions(set, get, state, queue),

      async refreshPlaylist(playlistId) {
        const origin = (await loadOrigins())[playlistId];
        if (!origin) return 'unknown';
        const read = origin.sourceUrl ? await readSpotifyLink(origin.sourceUrl) : null;
        if (!read?.ok) {
          if (read) console.warn('Could not re-read the Spotify playlist', read.error);
          set({ refreshTarget: playlistId });
          return 'needs_file';
        }
        return (await start(read.playlists, playlistId)) > 0 ? 'started' : 'nothing_new';
      },

      setRefreshTarget: (refreshTarget) => set({ refreshTarget }),
    };
  });
