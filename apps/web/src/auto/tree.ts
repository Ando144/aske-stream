import type { Playlist, Station } from '@aske/shared';
import type { AutoItem, AutoTree } from '../native/auto';
import type { LocalTrack } from '../storage/types';

export const AUTO_MAX_PINNED = 5;
export const AUTO_MAX_ITEMS = 200;

export type AutoTarget =
  | { kind: 'resume' }
  | { kind: 'liked'; trackId: string }
  | { kind: 'playlist'; playlistId: string; trackId: string }
  | { kind: 'radio'; stationId: string };

interface AutoLibrary {
  tracks: Record<string, LocalTrack>;
  playlists: readonly Playlist[] | Record<string, Playlist>;
  stations?: readonly Station[];
}

interface AutoLabels {
  resume: string;
  liked: string;
  radio: string;
  resumeSubtitle?: string;
}

const item = (id: string, track: LocalTrack): AutoItem => ({
  id,
  title: track.title,
  subtitle: track.artist,
  playable: true,
});

/** Liked songs, newest like first; podcasts stay out of the car. */
export function likedTracks(tracks: Record<string, LocalTrack>): LocalTrack[] {
  return Object.values(tracks)
    .filter((tr) => tr.likedAt != null && tr.kind !== 'podcast')
    .sort((a, b) => (b.likedAt ?? 0) - (a.likedAt ?? 0));
}

/** Favourite stations, newest like first. */
export function likedStations(stations: readonly Station[]): Station[] {
  return stations
    .filter((s) => s.likedAt != null)
    .sort((a, b) => (b.likedAt ?? 0) - (a.likedAt ?? 0));
}

function pinnedPlaylists(lib: AutoLibrary): Playlist[] {
  const all = Array.isArray(lib.playlists) ? lib.playlists : Object.values(lib.playlists);
  return (all as Playlist[])
    .filter(
      (p) =>
        p.pinnedAt != null &&
        !p.hiddenFromLibrary &&
        p.trackIds.some((id) => lib.tracks[id] !== undefined),
    )
    .sort((a, b) => (a.pinnedAt ?? 0) - (b.pinnedAt ?? 0))
    .slice(0, AUTO_MAX_PINNED);
}

export function buildAutoTree(lib: AutoLibrary, labels: AutoLabels): AutoTree {
  const root: AutoItem[] = [];
  const children: Record<string, AutoItem[]> = {};

  if (Object.keys(lib.tracks).length > 0) {
    root.push({
      id: 'resume',
      title: labels.resume,
      ...(labels.resumeSubtitle ? { subtitle: labels.resumeSubtitle } : {}),
      playable: true,
    });
  }

  const liked = likedTracks(lib.tracks);
  if (liked.length > 0) {
    root.push({ id: 'liked', title: labels.liked, playable: false });
    children.liked = liked.slice(0, AUTO_MAX_ITEMS).map((tr) => item(`liked:${tr.id}`, tr));
  }

  const stations = likedStations(lib.stations ?? []);
  if (stations.length > 0) {
    root.push({ id: 'radio', title: labels.radio, playable: false });
    children.radio = stations.slice(0, AUTO_MAX_ITEMS).map((s) => ({
      id: `radio:${s.id}`,
      title: s.name,
      subtitle: s.countryCode,
      playable: true,
    }));
  }

  for (const pl of pinnedPlaylists(lib)) {
    const key = `pl:${pl.id}`;
    root.push({ id: key, title: pl.name, playable: false });
    children[key] = pl.trackIds
      .flatMap((id) => (lib.tracks[id] ? [item(`${key}:${id}`, lib.tracks[id])] : []))
      .slice(0, AUTO_MAX_ITEMS);
  }
  return { root, children };
}

export function parseMediaId(id: string): AutoTarget | null {
  if (id === 'resume') return { kind: 'resume' };
  if (id.startsWith('liked:')) {
    const trackId = id.slice('liked:'.length);
    return trackId ? { kind: 'liked', trackId } : null;
  }
  if (id.startsWith('radio:')) {
    const stationId = id.slice('radio:'.length);
    return stationId ? { kind: 'radio', stationId } : null;
  }
  if (id.startsWith('pl:')) {
    const rest = id.slice('pl:'.length);
    const sep = rest.indexOf(':');
    if (sep <= 0 || sep === rest.length - 1) return null;
    return { kind: 'playlist', playlistId: rest.slice(0, sep), trackId: rest.slice(sep + 1) };
  }
  return null;
}
