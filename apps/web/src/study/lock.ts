/**
 * Everything about keeping the phone on Aske during a study session: portrait, then either the
 * pinned screen or the allowed-apps watcher. The store only hears whether it is holding.
 */
import { t, useI18n } from '../i18n';
import { StudyGuard, type GuardStopReason } from '../native/studyGuard';
import { StudyLock } from '../native/studyLock';
import { toast } from '../stores/ui';
import type { LockMode, StudySession } from './session';

export type LockState = 'starting' | 'on' | 'off';
export interface AllowedApp {
  id: string;
  label: string;
}

/** A lock just asked for may still be on its way (Android asks before pinning). */
export const LOCK_GRACE_MS = 6000;
const BAD_READINGS = 2;

export interface LockWatch {
  state: LockState;
  /** Bad readings in a row. */
  bad: number;
}

export function readLock(prev: LockWatch, good: boolean, sinceStartMs: number): LockWatch {
  if (good) return { state: 'on', bad: 0 };
  const bad = prev.bad + 1;
  const off = bad >= BAD_READINGS && sinceStartMs >= LOCK_GRACE_MS;
  return { state: off ? 'off' : prev.state, bad };
}

// Grows with every lock put on: an older one still under way must not go on.
let attempt = 0;
let held = false;
let mode: LockMode = 'pin';
let since = 0;
let watch: LockWatch = { state: 'off', bad: 0 };
let report: (state: LockState) => void = () => undefined;
// Label of the last app the user was brought back from, until the page is seen.
let pendingReturn: string | null = null;
let listening = false;

export function onLockChange(fn: (state: LockState) => void): void {
  report = fn;
}

function publish(next: LockWatch) {
  const changed = next.state !== watch.state;
  watch = next;
  if (changed) report(next.state);
}

async function safely(what: string, run: () => Promise<unknown>, toastKey?: 'study.err.pin') {
  try {
    await run();
  } catch (e) {
    console.error(what, e);
    if (toastKey) toast(t(toastKey));
  }
}

async function releaseNative() {
  await safely('could not cancel the chime', () => StudyLock.cancelChime());
  await safely('could not stop the app watcher', () => StudyGuard.stop());
  await safely('could not release the pinned screen', () => StudyLock.unpin());
  await safely('could not free the orientation', () => StudyLock.setPortrait({ on: false }));
}

export async function releaseLock(): Promise<void> {
  held = false;
  pendingReturn = null;
  await releaseNative();
}

/** True when this attempt must go no further; it undoes itself if the session was left. */
async function abandoned(mine: number) {
  if (mine !== attempt) return true;
  if (held) return false;
  await releaseNative();
  return true;
}

function announceReturn() {
  if (pendingReturn === null || document.visibilityState === 'hidden') return;
  const app = pendingReturn;
  pendingReturn = null;
  toast(app ? t('study.guard.returned', { app }) : t('study.guard.returnedUnknown'));
  void safely('could not answer the app watcher', () => StudyGuard.ack());
}

function onStopped(reason: GuardStopReason) {
  if (!held || mode !== 'guard') return;
  if (reason === 'permission' || reason === 'unanswered' || reason === 'closed') {
    publish({ state: 'off', bad: BAD_READINGS });
  }
}

async function listen() {
  if (listening) return;
  listening = true;
  document.addEventListener('visibilitychange', announceReturn);
  await StudyGuard.addListener('guardReturned', ({ label }) => {
    if (!held) return;
    pendingReturn = label;
    announceReturn();
  });
  await StudyGuard.addListener('guardStopped', ({ reason }) => onStopped(reason));
}

async function startGuard(session: StudySession, allowed: string[], mine: number) {
  const time = new Date(session.endsAt).toLocaleTimeString(useI18n.getState().language, {
    hour: '2-digit',
    minute: '2-digit',
  });
  await safely('could not listen to the app watcher', listen);
  try {
    await StudyGuard.start({
      endsAt: session.endsAt,
      allowed,
      title: t('study.guard.title'),
      text: t('study.guard.text', { time }),
    });
    if (mine === attempt && held) publish({ state: 'on', bad: 0 });
  } catch (e) {
    console.error('could not start the app watcher', e);
    if (mine !== attempt || !held) return;
    publish({ state: 'off', bad: BAD_READINGS });
    toast(t('study.err.guard'));
  }
}

function pinScreen() {
  return safely('could not pin the screen', () => StudyLock.pin(), 'study.err.pin');
}

function begin(next: LockMode) {
  held = true;
  mode = next;
  since = Date.now();
  pendingReturn = null;
  publish({ state: 'starting', bad: 0 });
  return ++attempt;
}

/** Schedules the chime, holds portrait and locks the way the session asks for. */
export async function engageLock(session: StudySession, allowed: string[]): Promise<void> {
  const mine = begin(session.lock);
  const { endsAt } = session;
  await safely(
    'could not schedule the chime',
    () => StudyLock.scheduleChime({ endsAt }),
    'study.err.pin',
  );
  if (await abandoned(mine)) return;
  await safely('could not lock the orientation', () => StudyLock.setPortrait({ on: true }));
  if (await abandoned(mine)) return;
  await (session.lock === 'guard' ? startGuard(session, allowed, mine) : pinScreen());
  await abandoned(mine);
}

/** The user asks to pin the screen, whatever was locking it before. */
export async function switchToPin(): Promise<void> {
  const mine = begin('pin');
  await safely('could not stop the app watcher', () => StudyGuard.stop());
  if (await abandoned(mine)) return;
  await pinScreen();
  await abandoned(mine);
}

async function isHolding() {
  if (mode === 'guard') return (await StudyGuard.status()).active;
  return (await StudyLock.status()).pin !== 'none';
}

export async function pollLock(): Promise<void> {
  if (!held) return;
  const mine = attempt;
  try {
    const good = await isHolding();
    if (mine !== attempt || !held) return;
    publish(readLock(watch, good, Date.now() - since));
  } catch (e) {
    console.error('could not read the lock state', e);
  }
}
