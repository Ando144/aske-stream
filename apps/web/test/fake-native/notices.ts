import type { AskeNoticesPlugin, NoticesConfig, NoticeTarget } from '../../src/native/notices';

declare global {
  interface Window {
    /** What the app sent to the plugin. */
    __notices?: {
      config: NoticesConfig | null;
      seen: string[];
      requests: number;
      granted: boolean;
    };
    /** Tests: the answer to Android's permission question (yes unless set to false). */
    __noticesAnswer?: boolean;
    /** Tests: a notification is tapped while the app is open. */
    __fakeNotices?: { tap(target: NoticeTarget): void };
  }
}

const listeners = new Set<(target: NoticeTarget) => void>();
const state = () => (window.__notices ??= { config: null, seen: [], requests: 0, granted: false });
let pendingRead = false;

if (typeof window !== 'undefined') {
  window.__fakeNotices = { tap: (target) => listeners.forEach((cb) => cb(target)) };
}

const TARGETS: NoticeTarget[] = ['update', 'recap-month', 'recap-year'];

/** Stand-in for a cold start: the page's `?notice=` is handed out only once. */
export async function takeNoticeTarget(): Promise<NoticeTarget | null> {
  if (pendingRead) return null;
  pendingRead = true;
  const value = new URLSearchParams(window.location.search).get('notice');
  return TARGETS.find((t) => t === value) ?? null;
}

export async function onNoticeOpen(cb: (target: NoticeTarget) => void): Promise<() => void> {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}

export async function configureNotices(config: NoticesConfig): Promise<void> {
  state().config = config;
}

export async function noticesGranted(): Promise<boolean> {
  return state().granted;
}

export async function requestNotices(): Promise<boolean> {
  const s = state();
  s.requests += 1;
  s.granted = window.__noticesAnswer !== false;
  return s.granted;
}

export async function markNoticeSeen(key: string): Promise<void> {
  state().seen.push(key);
}

export const AskeNotices: AskeNoticesPlugin = {
  configure: ({ config }) => configureNotices(config),
  status: async () => ({ granted: await noticesGranted() }),
  request: async () => ({ granted: await requestNotices() }),
  markSeen: ({ key }) => markNoticeSeen(key),
  takePending: async () => ({ target: await takeNoticeTarget() }),
  addListener: async (_event, listener) => {
    const off = await onNoticeOpen((target) => listener({ target }));
    return { remove: async () => off() };
  },
};
