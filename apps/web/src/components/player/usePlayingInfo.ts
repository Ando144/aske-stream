import { useT } from '../../i18n';
import { useTrackById } from '../../lib/trackLookup';
import { isSuggestionId } from '../../similar/types';
import { useCurrentTrackId, usePlayer } from '../../stores/player';
import { liveText, useRadioLive } from '../../stores/radioLive';

export interface PlayingInfo {
  kind: 'track' | 'radio' | 'none';
  title: string;
  subtitle: string;
  trackId: string | null;
  hasCover: boolean;
  favicon: string;
  liked: boolean;
}

export interface CurrentInfo extends PlayingInfo {
  /** The 'sg-' id in the player, even when `trackId` is the saved copy. */
  suggestionId: string | null;
}

/** What the player is showing right now, for the mini player, bar and full screen. */
export function usePlayingInfo(): CurrentInfo {
  const t = useT();
  const mode = usePlayer((s) => s.mode);
  const station = usePlayer((s) => s.station);
  const trackId = useCurrentTrackId();
  const track = useTrackById(trackId);
  const live = useRadioLive();

  if (mode === 'radio' && station) {
    return {
      kind: 'radio',
      title: station.name,
      subtitle: liveText(live, station.key) ?? (station.subtitle || t('player.radio')),
      trackId: null,
      hasCover: false,
      favicon: station.favicon,
      liked: false,
      suggestionId: null,
    };
  }
  if (mode === 'track' && track) {
    return {
      kind: 'track',
      title: track.title,
      subtitle: track.artist || t('library.unknownArtist'),
      trackId: track.id,
      hasCover: track.hasCover,
      favicon: '',
      liked: track.likedAt !== null,
      suggestionId: isSuggestionId(trackId) ? trackId : null,
    };
  }
  return {
    kind: 'none',
    title: '',
    subtitle: '',
    trackId: null,
    hasCover: false,
    favicon: '',
    liked: false,
    suggestionId: null,
  };
}
