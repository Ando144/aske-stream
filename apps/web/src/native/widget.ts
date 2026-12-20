import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { isNative } from './platform';

export type WidgetCommand = 'play' | 'shuffle' | 'library' | 'search';

/** Native plugin (apps/mobile/android/.../AskeWidgetPlugin.java). */
export interface AskeWidgetPlugin {
  /** The command the app was opened with from a widget; it is cleared once read. */
  takePending(): Promise<{ command: WidgetCommand | null }>;
  addListener(
    event: 'command',
    listener: (p: { command: WidgetCommand }) => void,
  ): Promise<PluginListenerHandle>;
}

export const AskeWidget = registerPlugin<AskeWidgetPlugin>('AskeWidget');

export async function takeWidgetCommand(): Promise<WidgetCommand | null> {
  if (!isNative) return null;
  try {
    const { command } = await AskeWidget.takePending();
    return command ?? null;
  } catch (err) {
    console.error('Could not read the widget command', err);
    return null;
  }
}

/** Calls `cb` for every widget command received while the app is open; resolves to the unsubscribe. */
export async function onWidgetCommand(cb: (c: WidgetCommand) => void): Promise<() => void> {
  if (!isNative) return () => {};
  try {
    const handle = await AskeWidget.addListener('command', ({ command }) => cb(command));
    return () => void handle.remove();
  } catch (err) {
    console.error('Could not listen for widget commands', err);
    return () => {};
  }
}
