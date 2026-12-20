import type { WidgetCommand } from '../../src/native/widget';

declare global {
  interface Window {
    __fakeWidget?: { emit(cmd: WidgetCommand): void };
  }
}

const listeners = new Set<(c: WidgetCommand) => void>();
let pendingRead = false;

/** Browser tests call this to pretend a widget button was tapped while the app is open. */
window.__fakeWidget = { emit: (cmd) => listeners.forEach((cb) => cb(cmd)) };

const COMMANDS: WidgetCommand[] = ['play', 'shuffle', 'library', 'search'];

/** Stand-in for a cold start: the page's `?widget=` is handed out only once. */
export async function takeWidgetCommand(): Promise<WidgetCommand | null> {
  if (pendingRead) return null;
  pendingRead = true;
  const value = new URLSearchParams(window.location.search).get('widget');
  return COMMANDS.find((c) => c === value) ?? null;
}

export async function onWidgetCommand(cb: (c: WidgetCommand) => void): Promise<() => void> {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}
