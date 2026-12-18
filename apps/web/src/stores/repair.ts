import { create } from 'zustand';
import { t } from '../i18n';
import { isOnWifi } from '../lib/power';
import { isNative } from '../native/platform';
import { kvGet, kvSet } from '../offline/db';
import {
  HEALTH_BATCH,
  HEALTH_KEY,
  INITIAL_HEALTH,
  applyResults,
  checkableIds,
  isRoundDue,
  pickBatch,
  splitBroken,
  type HealthResult,
  type HealthState,
} from '../downloads/health';
import { checkTrack } from '../downloads/healthCheck';
import { useDownloads } from '../stores/downloads';
import { takeSuspects } from '../downloads/suspects';
import { useLibrary } from './library';
import { useSetup } from './setup';
import { toast } from './ui';

const PAUSE_MS = 2000;

interface RepairState {
  broken: string[];
  checking: boolean;
  init(): Promise<void>;
  checkNow(): Promise<void>;
  repairAll(): Promise<number>;
  dismiss(): Promise<void>;
}

let health: HealthState = INITIAL_HEALTH;
let loaded = false;
let started = false;
/** Songs queued for replacement whose job has not finished yet. */
const awaiting = new Set<string>();
let watching = false;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const visible = () => document.visibilityState === 'visible';

async function loadHealth(): Promise<void> {
  if (loaded) return;
  health = { ...INITIAL_HEALTH, ...(await kvGet<HealthState>(HEALTH_KEY)) };
  loaded = true;
}

async function saveHealth(next: HealthState): Promise<void> {
  health = next;
  await kvSet(HEALTH_KEY, next);
}

async function runBatch(ids: string[]): Promise<Record<string, HealthResult>> {
  const home = useSetup.getState().config?.home;
  const tracks = useLibrary.getState().tracks;
  const results: Record<string, HealthResult> = {};
  if (!home) return results;
  for (const id of ids) {
    const track = tracks[id];
    if (track) results[id] = await checkTrack(track, home);
  }
  return results;
}

function announceNew(before: string[], after: string[]): void {
  const fresh = after.filter((id) => !before.includes(id)).length;
  if (fresh === 0) return;
  toast(t(fresh === 1 ? 'repair.found.one' : 'repair.found', { count: fresh }));
}

export const useRepair = create<RepairState>((set, get) => {
  async function step(ids: string[], suspects: string[], now: number): Promise<boolean> {
    const batch = pickBatch(ids, health, suspects, HEALTH_BATCH);
    const results = await runBatch(batch.ids);
    const before = health.broken;
    await saveHealth(applyResults(health, results, { ...batch, now }));
    set({ broken: health.broken });
    announceNew(before, health.broken);
    return batch.roundDone;
  }

  async function clearReplaced(ids: string[]): Promise<void> {
    const gone = new Set(ids);
    await saveHealth({ ...health, broken: health.broken.filter((id) => !gone.has(id)) });
    set({ broken: health.broken });
  }

  function watchReplacements(): void {
    if (watching) return;
    watching = true;
    useDownloads.subscribe((state) => {
      const finished = state.jobs
        .filter((j) => j.status === 'done' && j.replaceTrackId && awaiting.has(j.replaceTrackId))
        .map((j) => j.replaceTrackId!);
      if (finished.length === 0) return;
      finished.forEach((id) => awaiting.delete(id));
      void clearReplaced(finished);
    });
  }

  async function checkRound(ids: string[], suspects: string[]): Promise<void> {
    let pending = suspects;
    for (;;) {
      const done = await step(ids, pending, Date.now());
      pending = [];
      if (done) return;
      await pause(PAUSE_MS);
      if (!isRoundDue(health, Date.now(), { visible: visible(), onWifi: isOnWifi() })) return;
    }
  }

  async function checkSuspectsOnly(ids: string[], suspects: string[]): Promise<void> {
    const known = new Set(ids);
    const only = suspects.filter((id) => known.has(id));
    if (only.length === 0) return;
    const results = await runBatch(only);
    const before = health.broken;
    await saveHealth(
      applyResults(health, results, { nextCursor: health.cursor, roundDone: false, now: 0 }),
    );
    set({ broken: health.broken });
    announceNew(before, health.broken);
  }

  return {
    broken: [],
    checking: false,

    async init() {
      if (!isNative || started) return;
      started = true;
      await loadHealth();
      set({ broken: health.broken });
      const run = () => void get().checkNow();
      (navigator as { connection?: EventTarget }).connection?.addEventListener('change', run);
      window.addEventListener('online', run);
      document.addEventListener('visibilitychange', () => visible() && run());
      run();
    },

    async checkNow() {
      if (get().checking) return;
      set({ checking: true });
      try {
        await loadHealth();
        const home = useSetup.getState().config?.home;
        if (!home) return;
        const ids = checkableIds(Object.values(useLibrary.getState().tracks), home);
        const suspects = takeSuspects();
        const due = isRoundDue(health, Date.now(), { visible: visible(), onWifi: isOnWifi() });
        if (due) await checkRound(ids, suspects);
        else await checkSuspectsOnly(ids, suspects);
      } catch (cause) {
        console.warn('Health check stopped', cause);
      } finally {
        set({ checking: false });
      }
    },

    async repairAll() {
      const tracks = Object.values(useLibrary.getState().tracks);
      const { refetch } = splitBroken(tracks, health.broken);
      if (refetch.length === 0) return 0;
      watchReplacements();
      // The warning stays until each replacement job ends in `done`.
      refetch.forEach((track) => awaiting.add(track.id));
      let queued: number;
      try {
        queued = await useDownloads.getState().enqueue(
          refetch.map((track) => ({
            videoId: track.sourceRef!,
            title: track.title,
            author: track.artist,
            replaceTrackId: track.id,
          })),
          { quiet: true },
        );
      } catch (err) {
        refetch.forEach((track) => awaiting.delete(track.id));
        throw err;
      }
      toast(t(queued === 1 ? 'repair.queued.one' : 'repair.queued', { count: queued }));
      return queued;
    },

    async dismiss() {
      await saveHealth({ ...health, broken: [] });
      set({ broken: [] });
    },
  };
});
