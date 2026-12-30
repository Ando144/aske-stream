import { create } from 'zustand';
import { t } from '../i18n';
import { loadValue, savePref } from '../lib/storage';
import { isNative } from '../native/platform';
import { StudyGuard } from '../native/studyGuard';
import { StudyLock } from '../native/studyLock';
import { setAmbientLevel, stopAllAmbient, type AmbientId } from '../study/ambient';
import {
  engageLock,
  onLockChange,
  pollLock,
  releaseLock,
  switchToPin,
  type AllowedApp,
  type LockState,
} from '../study/lock';
import { buildStudyQueue } from '../study/queue';
import type { StudyRecord } from '../study/records';
import { getStudyRepo } from '../study/repo';
import {
  chimeWaitMs,
  clampStudyMinutes,
  createSession,
  musicFactor,
  restoreDecision,
  studiedMinutes,
  type LockMode,
  type StudySession,
  type StudySource,
} from '../study/session';
import { useLibrary } from './library';
import { usePlayer } from './player';
import type { PlayerState } from '../player/types';
import { useSleepTimer } from './sleepTimer';
import { recapVisible, useStats } from './stats';
import { toast } from './ui';

export type StudyPhase = 'idle' | 'running' | 'done';

type Ambient = Partial<Record<AmbientId, number>>;
interface StudyChoice {
  minutes: number;
  source: StudySource;
}

interface StudyState {
  phase: StudyPhase;
  session: StudySession | null;
  lock: LockState;
  /** Apps that may be opened while studying; none means the screen is pinned. */
  allowedApps: AllowedApp[];
  setAllowedApps: (apps: AllowedApp[]) => void;
  lastResult: { minutes: number; completed: boolean } | null;
  fellBack: boolean;
  ambient: Ambient;
  lastChoice: StudyChoice;
  start: (minutes: number, source: StudySource, lock?: LockMode) => Promise<void>;
  changeSource: (source: StudySource) => void;
  setAmbient: (id: AmbientId, level: number) => void;
  repin: () => Promise<void>;
  giveUp: () => Promise<void>;
  dismissDone: () => void;
}

const SESSION_KEY = 'study-session';
const AMBIENT_KEY = 'study-ambient';
const LAST_KEY = 'study-last';
const VOLUME_KEY = 'study-base-volume';
const APPS_KEY = 'study-allowed-apps';
const LOCK_POLL_TICKS = 2;
const RESTORE_STEPS = 6;
const RESTORE_STEP_MS = 200;

// Plumbing kept outside zustand: the UI does not render it.
let interval: ReturnType<typeof setInterval> | null = null;
let baseVolume: number | null = null;
// Last volume set by the study mode: a different current one means the user moved it.
let appliedVolume: number | null = null;
let ticks = 0;
let finishing = false;

function reportError(message: string, error: unknown, toastKey?: string) {
  console.error(message, error);
  if (toastKey) toast(t(toastKey as Parameters<typeof t>[0]));
}

function stopTick() {
  if (interval) clearInterval(interval);
  interval = null;
}

function setStudyVolume(volume: number) {
  usePlayer.getState().setVolume(volume);
  appliedVolume = volume;
}

function movedByUser(volume: number) {
  return appliedVolume !== null && volume !== appliedVolume;
}

function forgetVolume() {
  baseVolume = null;
  appliedVolume = null;
  savePref(VOLUME_KEY, null);
}

/**
 * Gives the volume back in `steps` (1 = at once). A volume chosen by the user wins. A muted
 * player is left alone (setVolume would unmute it) and the value is kept for later.
 */
async function restoreVolume(steps: number) {
  if (baseVolume === null) return;
  const from = usePlayer.getState().volume;
  for (let step = 1; step <= steps; step += 1) {
    if (steps > 1) await new Promise((resolve) => setTimeout(resolve, RESTORE_STEP_MS));
    const { volume, muted } = usePlayer.getState();
    if (movedByUser(volume)) break;
    if (muted) return;
    setStudyVolume(step === steps ? baseVolume : from + ((baseVolume - from) * step) / steps);
  }
  forgetVolume();
}

function applyVolume(session: StudySession, now: number) {
  const factor = musicFactor(session, now);
  if (factor >= 1) return;
  const { volume, muted } = usePlayer.getState();
  if (muted) return;
  if (baseVolume === null || movedByUser(volume)) {
    baseVolume = volume;
    // Kept on disk so a killed app can still give the volume back.
    savePref(VOLUME_KEY, baseVolume);
  }
  setStudyVolume(baseVolume * factor);
}

function applyAmbient(levels: Ambient) {
  for (const [id, level] of Object.entries(levels) as [AmbientId, number][]) {
    setAmbientLevel(id, level).catch((e) => console.error('ambient sound failed', e));
  }
}

function queueFor(source: StudySource) {
  const { tracks, order, playlists } = useLibrary.getState();
  const list = order.map((id) => tracks[id]).filter((tr) => !!tr);
  return buildStudyQueue(list, playlists, source);
}

/** A song is loaded, playing or paused. */
export function songLoaded(s: Pick<PlayerState, 'mode' | 'currentId'>): boolean {
  return s.mode === 'track' && !!s.currentId;
}

/** A song or a radio station is loaded: there is something to carry on with. */
export function musicLoaded(s: Pick<PlayerState, 'mode' | 'currentId'>): boolean {
  return s.mode === 'radio' || songLoaded(s);
}

function resumeIfPaused() {
  const { isPlaying, resume } = usePlayer.getState();
  if (!isPlaying) resume();
}

function playQueue(ids: string[], source: StudySource, playlistPath?: string) {
  const keepCurrent = songLoaded(usePlayer.getState());
  usePlayer.getState().playTracks(ids, null, {
    shuffle: true,
    keepCurrent,
    context: {
      label: t('study.queueLabel'),
      cycleKey: `study:${source.kind}`,
      ...(playlistPath ? { path: playlistPath } : {}),
    },
  });
  if (keepCurrent) resumeIfPaused();
}

/** Puts the music of `source`; `null` (and a warning) when there is none. */
function playSource(source: StudySource): { fellBack: boolean } | null {
  if (source.kind === 'keep') return { fellBack: false };
  const { ids, fellBack } = queueFor(source);
  if (ids.length === 0) {
    toast(t('study.err.noMusic'));
    return null;
  }
  const isPlaylist = source.kind === 'playlist' && !fellBack;
  playQueue(ids, source, isPlaylist ? `/playlist/${source.id}` : undefined);
  return { fellBack };
}

/** "Keep" only says something about this session, so it is not remembered as a source. */
function rememberChoice(previous: StudyChoice, minutes: number, source: StudySource) {
  const choice = { minutes, source: source.kind === 'keep' ? previous.source : source };
  savePref(LAST_KEY, choice);
  return choice;
}

async function saveRecord(session: StudySession, now: number, completed: boolean) {
  if (!recapVisible(useStats.getState().consent)) return;
  const record: StudyRecord = {
    id: session.id,
    startedAt: session.startedAt,
    endedAt: Math.min(now, session.endsAt),
    plannedMin: session.plannedMin,
    studiedMin: studiedMinutes(session, now),
    completed,
  };
  try {
    await getStudyRepo().put(record);
  } catch (e) {
    reportError('could not save the study record', e, 'study.err.save');
  }
}

function silenceAmbient() {
  try {
    stopAllAmbient();
  } catch (e) {
    reportError('could not stop the ambient sound', e);
  }
}

/** The music keeps playing: it is only lowered while the chime sounds. */
async function playChime(session: StudySession, waitMs: number) {
  try {
    await StudyLock.chimeNow({ endsAt: session.endsAt });
  } catch (e) {
    reportError('could not play the chime', e);
  }
  if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs));
}

async function finish(completed: boolean) {
  const { session } = useStudy.getState();
  if (!session || finishing) return;
  finishing = true;
  try {
    await endSession(session, completed);
  } finally {
    finishing = false;
  }
}

async function endSession(session: StudySession, completed: boolean) {
  stopTick();
  const now = Date.now();
  silenceAmbient();
  try {
    if (completed) await playChime(session, chimeWaitMs(session, now));
    await restoreVolume(completed ? RESTORE_STEPS : 1);
  } finally {
    await releaseLock();
  }
  await saveRecord(session, now, completed);
  savePref(SESSION_KEY, null);
  const minutes = studiedMinutes(session, now);
  useStudy.setState({
    phase: completed ? 'done' : 'idle',
    session: null,
    lock: 'off',
    lastResult: { minutes, completed },
  });
  if (!completed) toast(t('study.gaveUp', { minutes }));
}

function tick() {
  const { session } = useStudy.getState();
  if (!session) return;
  const now = Date.now();
  if (now >= session.endsAt) {
    // Nothing left of the chime (the page woke late): lowering the music would be pointless.
    if (chimeWaitMs(session, now) > 0) applyVolume(session, now);
    void finish(true);
    return;
  }
  applyVolume(session, now);
  ticks += 1;
  if (ticks % LOCK_POLL_TICKS === 0) void pollLock();
}

function startTick() {
  stopTick();
  ticks = 0;
  interval = setInterval(tick, 1000);
}

function isAllowedApp(v: unknown): v is AllowedApp {
  if (typeof v !== 'object' || v === null) return false;
  const { id, label } = v as Record<string, unknown>;
  return typeof id === 'string' && id !== '' && typeof label === 'string' && label !== '';
}

function loadAllowedApps(): AllowedApp[] {
  const saved = loadValue<unknown>(APPS_KEY, []);
  return Array.isArray(saved) ? saved.filter(isAllowedApp) : [];
}

function lockFor(session: StudySession) {
  const allowed = useStudy.getState().allowedApps.map((app) => app.id);
  return engageLock(session, allowed);
}

const DEFAULT_CHOICE: StudyChoice = { minutes: 25, source: { kind: 'library' } };

export const useStudy = create<StudyState>((set, get) => ({
  phase: 'idle',
  session: null,
  lock: 'off',
  allowedApps: loadAllowedApps(),
  lastResult: null,
  fellBack: false,
  ambient: loadValue<Ambient>(AMBIENT_KEY, {}),
  lastChoice: loadValue<StudyChoice>(LAST_KEY, DEFAULT_CHOICE),

  setAllowedApps(apps) {
    savePref(APPS_KEY, apps);
    set({ allowedApps: apps });
  },

  async start(minutes, requested, lock) {
    if (get().phase === 'running') return;
    const nothingToKeep = requested.kind === 'keep' && !musicLoaded(usePlayer.getState());
    const source = nothingToKeep ? get().lastChoice.source : requested;
    const played = playSource(source);
    if (!played) return;
    if (source.kind === 'keep') resumeIfPaused();
    useSleepTimer.getState().cancel();
    const mode = lock ?? (get().allowedApps.length ? 'guard' : 'pin');
    const session = createSession(Date.now(), minutes, source, crypto.randomUUID(), mode);
    savePref(SESSION_KEY, session);
    const lastChoice = rememberChoice(get().lastChoice, clampStudyMinutes(minutes), source);
    set({ phase: 'running', session, fellBack: played.fellBack, lastChoice, lastResult: null });
    applyAmbient(get().ambient);
    startTick();
    await lockFor(session);
  },

  changeSource(source) {
    const { session, lastChoice } = get();
    if (!session) return;
    const played = playSource(source);
    if (!played) return;
    const next = { ...session, source };
    savePref(SESSION_KEY, next);
    const choice = rememberChoice(lastChoice, lastChoice.minutes, source);
    set({ session: next, fellBack: played.fellBack, lastChoice: choice });
  },

  setAmbient(id, level) {
    const ambient = { ...get().ambient, [id]: level };
    savePref(AMBIENT_KEY, ambient);
    set({ ambient });
    applyAmbient({ [id]: level });
  },

  async repin() {
    const { session } = get();
    if (!session) return;
    const next: StudySession = { ...session, lock: 'pin' };
    savePref(SESSION_KEY, next);
    set({ session: next });
    await switchToPin();
  },

  giveUp: () => finish(false),

  dismissDone() {
    set({ phase: 'idle', lastResult: null });
  },
}));

onLockChange((lock) => useStudy.setState({ lock }));

function restoreSavedVolume(resuming: boolean) {
  const saved = loadValue<number | null>(VOLUME_KEY, null);
  if (typeof saved !== 'number') return;
  const { volume, muted } = usePlayer.getState();
  if (resuming || muted) {
    baseVolume = saved;
    appliedVolume = resuming ? null : volume;
    return;
  }
  usePlayer.getState().setVolume(saved);
  forgetVolume();
}

/** Resumes (or closes) a session saved before the app was reloaded or killed. */
export function restoreStudySession(): void {
  const decision = restoreDecision(loadValue<unknown>(SESSION_KEY, null), Date.now());
  restoreSavedVolume(decision.kind === 'resume');
  if (decision.kind === 'none') {
    // A watcher left over from a session that is no longer saved.
    if (isNative) {
      StudyGuard.stop().catch((e) => console.error('could not stop the app watcher', e));
    }
    return;
  }
  const { session } = decision;
  if (decision.kind === 'resume') {
    useStudy.setState({ phase: 'running', session });
    applyAmbient(useStudy.getState().ambient);
    startTick();
    // Neither the alarm nor the watcher survives a phone restart.
    void lockFor(session);
    return;
  }
  const now = Date.now();
  useStudy.setState({
    phase: 'done',
    session: null,
    lastResult: { minutes: studiedMinutes(session, now), completed: true },
  });
  savePref(SESSION_KEY, null);
  void saveRecord(session, now, true).then(releaseLock);
}

restoreStudySession();
