import type { ReactNode } from 'react';
import { BookmarkPlus, ListEnd, ListPlus, ListStart } from 'lucide-react';
import { useT } from '../i18n';
import type { LocalTrack } from '../storage/types';
import { useKeep, useKeepStatus } from '../stores/keep';
import { usePlayer } from '../stores/player';
import { useUi } from '../stores/ui';
import { Cover } from './Cover';
import { Sheet } from './Sheet';

/** The ⋮ menu of a suggested song that is not in the library yet. */
export function SuggestionMenu({ track, children }: { track: LocalTrack; children: ReactNode }) {
  const t = useT();
  const close = useUi((s) => s.closeTrackMenu);
  const saving = useKeepStatus(track.id) === 'saving';

  const run = (fn: () => void) => () => {
    close();
    fn();
  };
  // The keep sheet saves the song if needed and asks for the playlist.
  const keep = run(() => useKeep.getState().open(track.id));

  return (
    <Sheet onClose={close} label={track.title}>
      <div className="sheet-header">
        <Cover trackId={track.id} hasCover={track.hasCover} />
        <div className="grow">
          <div className="track-title">{track.title}</div>
          <div className="muted small ellipsis">{track.artist}</div>
        </div>
      </div>

      <button className="menu-item" onClick={keep}>
        <BookmarkPlus size={20} /> {saving ? t('similar.keepSaving') : t('similar.keep')}
      </button>
      <button className="menu-item" onClick={run(() => usePlayer.getState().playNext([track.id]))}>
        <ListStart size={20} /> {t('track.playNext')}
      </button>
      <button
        className="menu-item"
        onClick={run(() => usePlayer.getState().addToQueue([track.id]))}
      >
        <ListEnd size={20} /> {t('track.addToQueue')}
      </button>
      <button className="menu-item" onClick={keep}>
        <ListPlus size={20} /> {t('track.addToPlaylist')}
      </button>
      {children}
    </Sheet>
  );
}
