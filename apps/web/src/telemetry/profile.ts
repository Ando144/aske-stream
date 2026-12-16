import {
  TELEMETRY_EXTRA_LIMITS as LIMIT,
  type TelemetryHome,
  type TelemetryProfile,
} from '@aske/shared/telemetryExtra';
import { useI18n } from '../i18n';
import { useGroups } from '../stores/groups';
import { useLibrary } from '../stores/library';
import { getHome } from '../stores/setup';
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

export async function buildProfile(): Promise<TelemetryProfile> {
  const { order, playlists } = useLibrary.getState();
  return {
    tracks: Math.min(order.length, LIMIT.maxTracks),
    playlists: Math.min(playlists.length, LIMIT.maxPlaylists),
    homes: usedHomes(),
    language: useI18n.getState().language,
    groups: Math.min(useGroups.getState().groups.length, LIMIT.maxGroups),
    device: await readDevice(),
  };
}
