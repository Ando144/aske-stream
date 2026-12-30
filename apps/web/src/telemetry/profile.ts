import {
  TELEMETRY_EXTRA_LIMITS as LIMIT,
  type TelemetryHome,
  type TelemetryProfile,
} from '@aske/shared/telemetryExtra';
import type { TelemetrySetup } from '@aske/shared/telemetryDetail';
import { useI18n } from '../i18n';
import { useGroups } from '../stores/groups';
import { useLibrary } from '../stores/library';
import { useOffline } from '../stores/offline';
import { usePrefs } from '../stores/prefs';
import { getHome } from '../stores/setup';
import { detailAllowed } from '../stores/stats';
import { useTaste } from '../stores/taste';
import { readDevice } from './device';

const HOMES: readonly TelemetryHome[] = ['device', 'drive', 'cloudflare'];

function usedHomes(): TelemetryHome[] {
  const current = getHome().kind;
  const tracks = Object.values(useLibrary.getState().tracks);
  const others = HOMES.filter(
    (home) => home !== current && tracks.some((track) => Boolean(track.locations?.[home])),
  );
  return [current, ...others];
}

function buildSetup(): TelemetrySetup {
  const tracks = Object.values(useLibrary.getState().tracks);
  const current = getHome().kind;
  // Without locations, a song is where the library lives.
  const songsIn = (home: TelemetryHome) =>
    tracks.filter((t) => (t.locations ? Boolean(t.locations[home]) : home === current)).length;
  const { crossfadeSeconds, mixesEnabled } = usePrefs.getState();
  return {
    songs: {
      device: songsIn('device'),
      drive: songsIn('drive'),
      cloudflare: songsIn('cloudflare'),
    },
    offlineSongs: Object.keys(useOffline.getState().entries).length,
    crossfadeSeconds: Math.round(crossfadeSeconds),
    mixes: mixesEnabled,
    learning: useTaste.getState().consent === 'on',
  };
}

export async function buildProfile(): Promise<TelemetryProfile> {
  const { order, playlists } = useLibrary.getState();
  return {
    tracks: Math.min(order.length, LIMIT.maxTracks),
    playlists: Math.min(playlists.length, LIMIT.maxPlaylists),
    homes: usedHomes(),
    language: useI18n.getState().language,
    groups: Math.min(useGroups.getState().groups.length, LIMIT.maxGroups),
    device: await readDevice(),
    ...(detailAllowed() && { setup: buildSetup() }),
  };
}
