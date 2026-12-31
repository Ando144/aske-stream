import { t } from '../i18n';
import {
  autoBridge,
  type AutoAction,
  type AutoBridge,
  type AutoNowPlaying,
  type AutoPlayback,
} from '../native/auto';
import { findTrack } from '../lib/trackLookup';
import { isNative } from '../native/platform';
import { resolveCoverDataUrl } from '../storage/media';
import { useLibrary } from '../stores/library';
import { usePlayer } from '../stores/player';
import { stationToItem, useRadio } from '../stores/radio';
import { liveText, useRadioLive } from '../stores/radioLive';
import { watchRadioRecents } from '../stores/radioRecents';
import { countFeature } from '../telemetry/usage';
import { buildAutoTree, likedStations, likedTracks, parseMediaId, type AutoTarget } from './tree';

const TREE_DEBOUNCE_MS = 1000;
const TICK_MS = 5000;
const SEEK_JUMP_MS = 2000;

interface Deps {
  bridge?: AutoBridge;
}

function currentNowPlaying(): AutoNowPlaying | null {
  const p = usePlayer.getState();
  if (p.mode === 'radio' && p.station) {
    return {
      title: p.station.name,
      artist: liveText(useRadioLive.getState(), p.station.key) ?? t('player.live'),
      album: t('player.radio'),
      durationMs: 0,
      kind: 'radio',
    };
  }
  const track = findTrack(p.currentId);
  if (p.mode !== 'track' || !track) return null;
  return {
    title: track.title,
    artist: track.artist,
    album: track.album,
    durationMs: track.durationMs,
    kind: 'track',
  };
}

function currentPlayback(): AutoPlayback {
  const p = usePlayer.getState();
  if (p.mode === 'idle') return { state: 'none', positionMs: 0, speed: 1 };
  return {
    state: p.isPlaying ? 'playing' : 'paused',
    positionMs: Math.round(p.position * 1000),
    speed: p.rate || 1,
  };
}

/** Previous and next in the car walk the favourite stations. */
async function playStationById(stationId: string): Promise<void> {
  // The car can ask before the app has read its stations.
  if (!useRadio.getState().loaded) await useRadio.getState().load();
  const list = likedStations(useRadio.getState().stations);
  const station = list.find((s) => s.id === stationId);
  if (station) usePlayer.getState().playStation(stationToItem(station), list.map(stationToItem));
}

function playTarget(target: AutoTarget): void {
  const player = usePlayer.getState();
  const lib = useLibrary.getState();
  if (target.kind === 'resume') {
    if (player.currentId) {
      player.resume();
      return;
    }
    const first = likedTracks(lib.tracks)[0];
    if (first) player.playTracks([first.id], first.id, { context: { label: t('auto.liked') } });
    return;
  }
  if (target.kind === 'liked') {
    const ids = likedTracks(lib.tracks).map((tr) => tr.id);
    player.playTracks(ids, target.trackId, { context: { label: t('auto.liked') } });
    return;
  }
  if (target.kind === 'radio') {
    void playStationById(target.stationId);
    return;
  }
  const pl = lib.playlists.find((p) => p.id === target.playlistId);
  if (!pl) return;
  const ids = pl.trackIds.filter((id) => lib.tracks[id] !== undefined);
  player.playTracks(ids, target.trackId, {
    context: { label: pl.name, path: `/playlist/${pl.id}` },
  });
}

export function handleAutoAction(a: AutoAction): void {
  const player = usePlayer.getState();
  switch (a.action) {
    case 'play':
      player.resume();
      break;
    case 'pause':
    case 'stop':
      player.pause();
      break;
    case 'next':
      player.next();
      break;
    case 'previous':
      player.previous();
      break;
    case 'seek':
      player.seek(a.positionMs / 1000);
      break;
    case 'playItem': {
      const target = parseMediaId(a.mediaId);
      if (target) playTarget(target);
      break;
    }
  }
}

/**
 * Mirrors library, stations and player into Android Auto and applies what the car asks for.
 * It also starts the list of recently heard stations, which the web keeps too.
 */
export function startAutoSync(deps: Deps = {}): () => void {
  const unRecents = watchRadioRecents();
  if (!deps.bridge && !isNative) return unRecents;
  const bridge = deps.bridge ?? autoBridge;

  const pushTree = () => {
    const { tracks, playlists } = useLibrary.getState();
    const { stations } = useRadio.getState();
    const labels = { resume: t('auto.resume'), liked: t('auto.liked'), radio: t('auto.radio') };
    void bridge.setTree(buildAutoTree({ tracks, playlists, stations }, labels));
  };
  const pushPlayback = () => void bridge.setPlayback(currentPlayback());
  const pushNowPlaying = () => {
    const info = currentNowPlaying();
    void bridge.setNowPlaying(info);
    const id = usePlayer.getState().currentId;
    const track = findTrack(id);
    if (!info || !track?.hasCover || usePlayer.getState().mode !== 'track') return;
    void resolveCoverDataUrl(track).then((artwork) => {
      if (artwork && usePlayer.getState().currentId === id) {
        void bridge.setNowPlaying({ ...info, artwork });
      }
    });
  };

  let treeTimer: ReturnType<typeof setTimeout> | undefined;
  const scheduleTree = () => {
    clearTimeout(treeTimer);
    treeTimer = setTimeout(pushTree, TREE_DEBOUNCE_MS);
  };

  let lastKey = '';
  let lastPlaying = usePlayer.getState().isPlaying;
  let lastPos = usePlayer.getState().position;
  const unPlayer = usePlayer.subscribe((s) => {
    const key = `${s.mode}|${s.currentId ?? ''}|${s.station?.key ?? ''}`;
    if (key !== lastKey) {
      lastKey = key;
      pushNowPlaying();
      pushPlayback();
    } else if (s.isPlaying !== lastPlaying) {
      pushPlayback();
    } else if (Math.abs(s.position - lastPos) * 1000 > SEEK_JUMP_MS) {
      pushPlayback();
    }
    lastPlaying = s.isPlaying;
    lastPos = s.position;
  });

  const unLive = useRadioLive.subscribe(() => {
    if (usePlayer.getState().mode === 'radio') pushNowPlaying();
  });

  let lib = useLibrary.getState();
  const unLibrary = useLibrary.subscribe((s) => {
    if (s.tracks !== lib.tracks || s.playlists !== lib.playlists) scheduleTree();
    lib = s;
  });

  const unRadio = useRadio.subscribe((s, prev) => {
    if (s.stations !== prev.stations) scheduleTree();
  });

  const ticker = setInterval(() => {
    if (!usePlayer.getState().isPlaying) return;
    pushPlayback();
  }, TICK_MS);

  const unAction = bridge.onAction(handleAutoAction);
  const unConnection = bridge.onConnection((connected) => {
    if (!connected) return;
    countFeature('android_auto');
    pushTree();
    pushNowPlaying();
    pushPlayback();
  });

  // The car may already be connected before the web listens, so no `connection` event arrives.
  pushTree();

  return () => {
    clearTimeout(treeTimer);
    clearInterval(ticker);
    unPlayer();
    unLive();
    unLibrary();
    unRadio();
    unRecents();
    unAction();
    unConnection();
  };
}
