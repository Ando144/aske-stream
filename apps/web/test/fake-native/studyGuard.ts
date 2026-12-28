import type {
  GuardPermissions,
  GuardStopReason,
  InstalledApp,
  StudyGuardPlugin,
} from '../../src/native/studyGuard';

/**
 * In-memory stand-in for the allowed-apps watcher. localStorage 'aske:test-guard' = 'granted'
 * starts with both permissions (default 'none'); 'aske:test-guard-stuck' = '1' means opening the
 * settings grants nothing. Browser tests drive it through window.__studyGuard.
 */

const icon = (color: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72"><rect width="72" height="72" rx="16" fill="${color}"/></svg>`,
  )}`;

const APPS: InstalledApp[] = [
  { id: 'com.test.calculator', label: 'Calculator', icon: icon('#607d8b') },
  { id: 'com.test.camera', label: 'Camera', icon: icon('#455a64') },
  { id: 'com.test.dictionary', label: 'Dictionary', icon: icon('#8d6e63') },
  { id: 'com.test.maps', label: 'Maps', icon: icon('#43a047') },
  { id: 'com.test.messages', label: 'Messages', icon: icon('#1e88e5') },
  { id: 'com.test.notes', label: 'Notes', icon: icon('#fdd835') },
];

type Events = { guardReturned: { id: string; label: string }; guardStopped: { reason: string } };
type Listener = (data: never) => void;

const listeners: Record<keyof Events, Set<Listener>> = {
  guardReturned: new Set(),
  guardStopped: new Set(),
};
const opened: string[] = [];
let granted: GuardPermissions | null = null;
let active = false;
let stoppedBy: GuardStopReason | null = null;

function current(): GuardPermissions {
  const all = localStorage.getItem('aske:test-guard') === 'granted';
  granted ??= { usage: all, overlay: all };
  return { ...granted };
}

function emit<E extends keyof Events>(event: E, data: Events[E]) {
  for (const fn of listeners[event]) fn(data as never);
}

function stopAs(reason: GuardStopReason) {
  if (!active) return;
  active = false;
  stoppedBy = reason;
}

const failure = (code: string) => Object.assign(new Error(code), { code });

export const StudyGuard: StudyGuardPlugin = {
  listApps: async (o) => ({ apps: APPS.filter((a) => !o?.ids || o.ids.includes(a.id)) }),
  permissions: async () => current(),
  openPermission: async ({ which }) => {
    const now = current();
    if (which === 'appInfo' || localStorage.getItem('aske:test-guard-stuck') === '1') return;
    granted = { ...now, [which]: true };
  },
  start: async () => {
    const { usage, overlay } = current();
    if (!usage || !overlay) throw failure('permission');
    active = true;
    stoppedBy = null;
  },
  stop: async () => stopAs('requested'),
  status: async () => ({ active, stoppedBy }),
  openApp: async ({ id }) => {
    if (!APPS.some((a) => a.id === id)) throw failure('not_found');
    opened.push(id);
  },
  ack: async () => undefined,
  addListener: async (event: keyof Events, fn: Listener) => {
    listeners[event].add(fn);
    return {
      remove: async () => {
        listeners[event].delete(fn);
      },
    };
  },
};

Object.assign(window, {
  __studyGuard: {
    returned: (label: string) => emit('guardReturned', { id: 'com.test.other', label }),
    stopped: (reason: GuardStopReason) => {
      stopAs(reason);
      emit('guardStopped', { reason });
    },
    opened,
    get active() {
      return active;
    },
  },
});
