import type { SourceTrack } from '@aske/shared/spotify/types';
import { useT } from '../../i18n';
import { GeneratedArt } from '../art/GeneratedArt';

/** Songs of a Spotify playlist with a checkbox each; the selection holds list indexes. */
export function SpotifyPickList({
  tracks,
  selected,
  onChange,
}: {
  tracks: readonly SourceTrack[];
  selected: ReadonlySet<number>;
  onChange: (next: Set<number>) => void;
}) {
  const t = useT();
  const toggle = (index: number) => {
    const next = new Set(selected);
    if (!next.delete(index)) next.add(index);
    onChange(next);
  };

  return (
    <>
      <div className="row small share-pick-bar">
        <span aria-live="polite">
          {t('pick.selected', { count: selected.size, total: tracks.length })}
        </span>
        <span className="row">
          <button
            type="button"
            className="btn small"
            onClick={() => onChange(new Set(tracks.keys()))}
          >
            {t('pick.all')}
          </button>
          <button type="button" className="btn small" onClick={() => onChange(new Set())}>
            {t('pick.none')}
          </button>
        </span>
      </div>
      <div className="dl-entries dl-pick">
        {tracks.map((track, i) => (
          <label key={i} className="row small dl-pick-row">
            <input type="checkbox" checked={selected.has(i)} onChange={() => toggle(i)} />
            <GeneratedArt seed={track.title} kind="song" size={32} />
            <span className="ellipsis">
              {track.title}
              {track.artists.length > 0 && (
                <span className="muted"> · {track.artists.join(', ')}</span>
              )}
            </span>
          </label>
        ))}
      </div>
    </>
  );
}
