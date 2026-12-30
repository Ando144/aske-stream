import { t } from '../i18n';
import { mainLibraryIds } from '../lib/mainLibrary';
import { onWidgetCommand, takeWidgetCommand, type WidgetCommand } from '../native/widget';
import { LIBRARY_CYCLE_KEY } from '../player/shuffleCycle';
import type { PlayContext } from '../player/types';
import { useLibrary } from '../stores/library';
import { usePlayer } from '../stores/player';
import { toast } from '../stores/ui';
import { countFeature } from '../telemetry/usage';

export interface WidgetLaunchDeps {
  player: {
    currentId: string | null;
    resume(): void;
    playTracks(
      ids: string[],
      startId: string | null,
      opts?: { shuffle?: boolean; context?: PlayContext },
    ): void;
  };
  libraryIds(): string[];
  navigate(path: string): void;
  notify(key: 'widget.nothingToResume' | 'widget.emptyLibrary'): void;
}

function shuffleLibrary(deps: WidgetLaunchDeps): void {
  const ids = deps.libraryIds();
  if (!ids.length) {
    deps.navigate('/download');
    deps.notify('widget.emptyLibrary');
    return;
  }
  deps.player.playTracks(ids, null, {
    shuffle: true,
    context: { label: t('nav.library'), path: '/', live: 'library', cycleKey: LIBRARY_CYCLE_KEY },
  });
}

function resume(deps: WidgetLaunchDeps): void {
  if (!deps.player.currentId) {
    deps.navigate('/');
    deps.notify('widget.nothingToResume');
    return;
  }
  deps.player.resume();
}

export function applyWidgetCommand(cmd: WidgetCommand, deps: WidgetLaunchDeps): void {
  if (cmd === 'play') resume(deps);
  else if (cmd === 'shuffle') shuffleLibrary(deps);
  else if (cmd === 'library') deps.navigate('/');
  else deps.navigate('/?focus=search');
}

function liveDeps(navigate: (p: string) => void): WidgetLaunchDeps {
  const player = usePlayer.getState();
  return {
    player,
    libraryIds: () => {
      const s = useLibrary.getState();
      return mainLibraryIds(s.order, s.tracks, s.playlists);
    },
    navigate,
    notify: (key) => toast(t(key)),
  };
}

/** Play and shuffle need the library, which arrives after the player restores its last song. */
function whenLibraryLoaded(run: () => void): () => void {
  if (useLibrary.getState().loaded) {
    run();
    return () => {};
  }
  const unsubscribe = useLibrary.subscribe((s) => {
    if (!s.loaded) return;
    unsubscribe();
    run();
  });
  return unsubscribe;
}

/** Handles the widget command that opened the app and the ones tapped later. */
export function startWidgetLaunch(navigate: (p: string) => void): () => void {
  let stopped = false;
  const cancels = new Set<() => void>();
  const handle = (cmd: WidgetCommand) => {
    if (stopped) return;
    countFeature('widget');
    const run = () => applyWidgetCommand(cmd, liveDeps(navigate));
    if (cmd === 'play' || cmd === 'shuffle') cancels.add(whenLibraryLoaded(run));
    else run();
  };
  let unlisten: (() => void) | undefined;
  void takeWidgetCommand().then((cmd) => cmd && handle(cmd));
  void onWidgetCommand(handle).then((off) => {
    if (stopped) off();
    else unlisten = off;
  });
  return () => {
    stopped = true;
    unlisten?.();
    cancels.forEach((cancel) => cancel());
  };
}
