import {
  TELEMETRY_DETAIL_FEATURES,
  TELEMETRY_EXTRA_LIMITS as LIMIT,
  TELEMETRY_FEATURES,
  type TelemetryFeature,
} from '@aske/shared/telemetryExtra';
import { monthKeyOfPeriod } from '../groups/snapshot';
import { loadValue, savePref } from '../lib/storage';
import { currentPeriod, shiftPeriod } from '../stats/recap';
import { useDownloads, type JobStatus } from '../stores/downloads';
import { useJam } from '../stores/jam';
import { useLibrary } from '../stores/library';
import { usePlayer } from '../stores/player';
import { useKeep } from '../stores/keep';
import { detailAllowed, maySendExtra, useStats } from '../stores/stats';
import { useStudy } from '../stores/study';
import { countSuccess } from './detail';

type FeatureCounts = Partial<Record<TelemetryFeature, number>>;

const KEY = 'telemetry-usage';

function sanitizeCounts(raw: unknown): FeatureCounts {
  const out: FeatureCounts = {};
  if (typeof raw !== 'object' || raw === null) return out;
  for (const feature of TELEMETRY_FEATURES) {
    const uses = (raw as Record<string, unknown>)[feature];
    if (typeof uses !== 'number' || !Number.isInteger(uses) || uses <= 0) continue;
    out[feature] = Math.min(uses, LIMIT.maxCount);
  }
  return out;
}

/** Saved counters of the current and the previous local month; anything older is left out. */
function readMonths(now: number): Record<string, FeatureCounts> {
  const saved = loadValue<Record<string, unknown> | null>(KEY, null);
  const current = currentPeriod('month', now);
  const out: Record<string, FeatureCounts> = {};
  for (const period of [shiftPeriod(current, -1), current]) {
    const month = monthKeyOfPeriod(period);
    if (saved && Object.hasOwn(saved, month)) out[month] = sanitizeCounts(saved[month]);
  }
  return out;
}

export function countFeature(feature: TelemetryFeature, now: number = Date.now()): void {
  const { consent, extra } = useStats.getState();
  if (!maySendExtra(consent, extra)) return;
  if ((TELEMETRY_DETAIL_FEATURES as readonly string[]).includes(feature) && !detailAllowed())
    return;
  const months = readMonths(Date.now());
  const month = monthKeyOfPeriod(currentPeriod('month', now));
  const counts = months[month] ?? {};
  const uses = Math.min((counts[feature] ?? 0) + 1, LIMIT.maxCount);
  savePref(KEY, { ...months, [month]: { ...counts, [feature]: uses } });
}

export function featureCountsFor(month: string): FeatureCounts {
  return readMonths(Date.now())[month] ?? {};
}

export function clearFeatureCounts(): void {
  savePref(KEY, {});
}

const isMix = (path: string | undefined) => !!path?.startsWith('/mix/');

function watchSuggestions(): () => void {
  const stopPlayer = usePlayer.subscribe((s, prev) => {
    if (s.similarOn && !prev.similarOn) countFeature('similar');
    if (isMix(s.contextInfo?.path) && s.contextInfo?.path !== prev.contextInfo?.path) {
      countFeature('mix');
    }
  });
  const stopKeep = useKeep.subscribe((s, prev) => {
    if (s.sending === prev.sending) return;
    const added = Object.keys(s.sending).filter((videoId) => !prev.sending[videoId]);
    added.forEach(() => countFeature('similar_saved'));
  });
  return () => {
    stopPlayer();
    stopKeep();
  };
}

function watchPlayer(): () => void {
  return usePlayer.subscribe((s, prev) => {
    if (s.mode === 'radio') {
      // Starting a station always buffers first; a restored one is idle.
      if (!s.buffering && !s.isPlaying) return;
      if (prev.mode !== 'radio' || s.station?.key !== prev.station?.key) countFeature('radio');
      return;
    }
    if (!s.currentId || s.currentId === prev.currentId) return;
    if (useLibrary.getState().tracks[s.currentId]?.kind === 'podcast') countFeature('podcast');
  });
}

// useJam publishes a new session before saving it, so only a resumed one is already stored.
function isRestoredJam(memberId: string): boolean {
  return loadValue<{ memberId?: string } | null>('jam-session-v1', null)?.memberId === memberId;
}

function watchJam(): () => void {
  return useJam.subscribe((s, prev) => {
    if (!s.session || prev.session || isRestoredJam(s.session.memberId)) return;
    countFeature(s.session.role === 'host' ? 'jam_host' : 'jam_join');
  });
}

function watchStudy(): () => void {
  return useStudy.subscribe((s, prev) => {
    if (s.phase === 'done' && prev.phase !== 'done') countFeature('study');
  });
}

// 'saving' comes after 'downloaded', so a job first seen there was already downloaded.
const DOWNLOADED: readonly JobStatus[] = ['downloaded', 'saving', 'done'];

function watchDownloads(): () => void {
  const counted = new Set<string>();
  const saved = new Set<string>();
  return useDownloads.subscribe((s, prev) => {
    if (s.jobs === prev.jobs) return;
    const before = new Map(prev.jobs.map((job) => [job.id, job.status]));
    for (const job of s.jobs) {
      if (job.status !== 'downloaded' && job.status !== 'done') continue;
      const previous = before.get(job.id);
      if (previous && previous !== 'done' && job.status === 'done' && !saved.has(job.id)) {
        saved.add(job.id);
        countSuccess('save');
      }
      // Jobs restored from storage have no previous status: they are not new downloads.
      if (!previous || DOWNLOADED.includes(previous) || counted.has(job.id)) continue;
      counted.add(job.id);
      countFeature('youtube_download');
      countSuccess('download');
    }
  });
}

/** Counts uses of the measured features from store changes. Returns an unsubscribe. */
export function startUsageWatch(): () => void {
  const stops = [watchPlayer(), watchJam(), watchStudy(), watchDownloads(), watchSuggestions()];
  return () => stops.forEach((stop) => stop());
}
