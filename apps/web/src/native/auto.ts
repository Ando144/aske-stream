import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { isNative } from './platform';

export interface AutoItem {
  id: string;
  title: string;
  subtitle?: string;
  playable: boolean;
}
export interface AutoTree {
  root: AutoItem[];
  children: Record<string, AutoItem[]>;
}
export interface AutoNowPlaying {
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  /** JPEG data URL. */
  artwork?: string;
  /** Absent means a song; the widget only remembers songs. */
  kind?: 'track' | 'radio';
}
export interface AutoPlayback {
  state: 'none' | 'paused' | 'playing';
  positionMs: number;
  speed: number;
}
export type AutoAction =
  | { action: 'play' | 'pause' | 'stop' | 'next' | 'previous' }
  | { action: 'seek'; positionMs: number }
  | { action: 'playItem'; mediaId: string };

export interface AutoBridge {
  setTree(tree: AutoTree): Promise<void>;
  setNowPlaying(info: AutoNowPlaying | null): Promise<void>;
  setPlayback(p: AutoPlayback): Promise<void>;
  /** Returns the function that removes the listener. */
  onAction(cb: (a: AutoAction) => void): () => void;
  /** Called when the car connects or disconnects. */
  onConnection(cb: (connected: boolean) => void): () => void;
}

/** Native plugin (apps/mobile/android/.../AskeAutoPlugin.java). */
interface AskeAutoPlugin {
  setTree(o: { tree: AutoTree }): Promise<void>;
  setNowPlaying(o: { info: AutoNowPlaying | null }): Promise<void>;
  setPlayback(p: AutoPlayback): Promise<void>;
  addListener(event: 'action', l: (a: AutoAction) => void): Promise<PluginListenerHandle>;
  addListener(
    event: 'connection',
    l: (c: { connected: boolean }) => void,
  ): Promise<PluginListenerHandle>;
}

const AskeAuto = registerPlugin<AskeAutoPlugin>('AskeAuto');

/** Subscribes now and returns a synchronous unsubscribe, even if the handle arrives later. */
function subscribe(add: () => Promise<PluginListenerHandle>, what: string): () => void {
  let handle: PluginListenerHandle | null = null;
  let cancelled = false;
  add().then(
    (h) => {
      if (cancelled) void h.remove();
      else handle = h;
    },
    (err) => console.error(`Could not listen for Android Auto ${what}`, err),
  );
  return () => {
    cancelled = true;
    if (handle) void handle.remove();
  };
}

async function guarded(run: () => Promise<void>, what: string): Promise<void> {
  if (!isNative) return;
  try {
    await run();
  } catch (err) {
    console.error(`Android Auto: could not ${what}`, err);
  }
}

export const autoBridge: AutoBridge = {
  setTree: (tree) => guarded(() => AskeAuto.setTree({ tree }), 'send the library'),
  setNowPlaying: (info) => guarded(() => AskeAuto.setNowPlaying({ info }), 'send the song'),
  setPlayback: (p) => guarded(() => AskeAuto.setPlayback(p), 'send the playback state'),
  onAction: (cb) =>
    isNative ? subscribe(() => AskeAuto.addListener('action', cb), 'actions') : () => {},
  onConnection: (cb) =>
    isNative
      ? subscribe(
          () => AskeAuto.addListener('connection', ({ connected }) => cb(connected)),
          'connection',
        )
      : () => {},
};
