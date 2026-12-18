// Fixes downloads by itself when YouTube changes: update yt-dlp (stable, then nightly), and if
// that is not enough wait 12 hours with the songs kept in the queue.
import { loadValue, savePref } from '../lib/storage';
import { Downloader } from '../native/downloader';
import { countError } from '../telemetry/errors';
import { batchForRetry } from './batch';
import {
  INITIAL_RECOVERY,
  RECOVERY_KEY,
  afterPark,
  afterSuccess,
  afterUpdate,
  decideFailure,
  type EngineChannel,
  type RecoveryState,
} from './engineRecovery';
import { classifyDownloadError } from './errors';
import { endedPatch, requeuePatch, type DownloadsState } from './jobsStore';
import type { DownloadJob } from './types';

export const ENGINE_KEY = 'downloader-engine';
/** Wait after an update that could not run (no internet) before trying again. */
const UPDATE_RETRY_MS = 3600 * 1000;

interface Deps {
  get: () => DownloadsState;
  set: (patch: Partial<DownloadsState>) => void;
  update: (jobId: string, patch: Partial<DownloadJob>) => void;
  resume: () => Promise<void>;
}

const isHeld = (j: DownloadJob) => j.status === 'queued' && j.heldUntil !== undefined;

export function createEngineRecovery({ get, set, update, resume }: Deps) {
  let state = loadValue<RecoveryState>(RECOVERY_KEY, INITIAL_RECOVERY);
  let updating = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const save = (next: RecoveryState) => {
    state = next;
    savePref(RECOVERY_KEY, next);
  };

  /** Puts the job back in the queue, away from the phone until `until`. */
  function hold(jobId: string, until: number) {
    update(jobId, { status: 'queued', progress: 0, error: undefined, heldUntil: until });
  }

  /** Sends held jobs back to the phone (all of them, or only those whose time has come). */
  function release(onlyExpired: boolean) {
    const now = Date.now();
    const batchId = batchForRetry(get().jobs, now);
    for (const j of get().jobs.filter(isHeld)) {
      if (onlyExpired && j.heldUntil! > now) continue;
      update(j.id, {
        ...requeuePatch(batchId),
        heldUntil: undefined,
        engineRetries: (j.engineRetries ?? 0) + 1,
      });
    }
  }

  function rearm() {
    if (timer) clearTimeout(timer);
    timer = undefined;
    const times = get()
      .jobs.filter(isHeld)
      .map((j) => j.heldUntil!);
    if (!times.length) return;
    timer = setTimeout(onTimer, Math.max(0, Math.min(...times) - Date.now()));
  }

  function onTimer() {
    timer = undefined;
    if (state.level === 'parked') {
      void tryNow();
      return;
    }
    release(true);
    rearm();
    void resume();
  }

  function park(until: number) {
    save(afterPark(state, until));
    set({ youtubeBroken: { parkedUntil: until } });
  }

  /** Installs the given yt-dlp channel; false when it could not (e.g. no internet). */
  async function installEngine(channel: EngineChannel): Promise<boolean> {
    updating = true;
    set({ engineRecovering: true });
    try {
      const { version } = await Downloader.updateEngine({ channel });
      const now = Date.now();
      savePref(ENGINE_KEY, now);
      set({ engine: { status: 'ready', version, updatedAt: now }, youtubeBroken: null });
      save(afterUpdate(state, channel));
      return true;
    } catch (err) {
      console.warn('yt-dlp update failed', err);
      return false;
    } finally {
      updating = false;
      set({ engineRecovering: false });
    }
  }

  async function updateThenRetry(channel: EngineChannel) {
    if (await installEngine(channel)) {
      release(false);
      void resume();
    } else {
      const until = Date.now() + UPDATE_RETRY_MS;
      for (const j of get().jobs.filter(isHeld)) hold(j.id, until);
      if (state.level === 'parked') park(until);
    }
    rearm();
  }

  function onFailure(job: DownloadJob, raw: string): boolean {
    if (classifyDownloadError(raw) !== 'youtube_changed') return false;
    countError('download', { code: 'youtube_changed' });
    void Downloader.ack({ jobId: job.id }).catch(() => undefined);
    const now = Date.now();
    const ctx = { now, engineUpdatedAt: get().engine.updatedAt, updating };
    const decision = decideFailure(state, job, ctx);
    if (decision.kind === 'give-up') {
      update(job.id, endedPatch(false, raw));
    } else if (decision.kind === 'hold') {
      hold(job.id, decision.until);
      park(decision.until);
      rearm();
    } else {
      hold(job.id, now + UPDATE_RETRY_MS);
      if (decision.kind === 'update') void updateThenRetry(decision.channel);
    }
    return true;
  }

  function onSuccess() {
    if (state.level === 'none') return;
    save(afterSuccess(state));
    set({ youtubeBroken: null });
    release(false);
    rearm();
    void resume();
  }

  /** "Try now": nightly straight away, whatever step the recovery was at. */
  async function tryNow() {
    if (updating) return;
    await updateThenRetry('nightly');
  }

  function init() {
    const now = Date.now();
    if (state.level === 'parked' && state.parkedUntil !== null) {
      if (state.parkedUntil > now) set({ youtubeBroken: { parkedUntil: state.parkedUntil } });
      else void tryNow();
    }
    if (state.level !== 'parked') release(true);
    rearm();
  }

  /** Remembers which yt-dlp channel is installed (a weekly update may go back to stable). */
  function setChannel(channel: EngineChannel) {
    if (state.channel !== channel) save({ ...state, channel });
  }

  return { onFailure, onSuccess, tryNow, init, setChannel, channel: () => state.channel };
}
