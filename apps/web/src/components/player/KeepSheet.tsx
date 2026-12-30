import { useEffect } from 'react';
import { Check, Plus } from 'lucide-react';
import type { Playlist } from '@aske/shared';
import { songCount, useT } from '../../i18n';
import { useTrackById } from '../../lib/trackLookup';
import { playingPlaylistId } from '../../similar/keepStatus';
import { SUGGESTION_PREFIX } from '../../similar/types';
import type { LocalTrack } from '../../storage/types';
import { useKeep, useKeepStatus } from '../../stores/keep';
import { useLibrary } from '../../stores/library';
import { usePlayer } from '../../stores/player';
import { promptDialog, useUi } from '../../stores/ui';
import { Cover } from '../Cover';
import { PlaylistArt } from '../PlaylistArt';
import { Sheet } from '../Sheet';
import '../../keepSheet.css';

/** Where a just saved suggestion goes: a playlist, or only the library. */
export function KeepSheet() {
  const suggestionId = useKeep((s) => s.sheet?.suggestionId ?? null);
  const track = useTrackById(suggestionId);
  const gone = !!suggestionId && !track;

  useEffect(() => {
    if (gone) useKeep.getState().close();
  }, [gone]);

  if (!suggestionId || !track) return null;
  return <KeepContent suggestionId={suggestionId} track={track} />;
}

function KeepContent({ suggestionId, track }: { suggestionId: string; track: LocalTrack }) {
  const t = useT();
  const close = useKeep((s) => s.close);
  return (
    <Sheet onClose={close} label={track.title} className="sheet keep-sheet">
      <KeepHeader suggestionId={suggestionId} track={track} />
      <PlaylistChoices suggestionId={suggestionId} track={track} />
      <button className="btn keep-only" onClick={close}>
        {t('similar.keepOnlyLibrary')}
      </button>
    </Sheet>
  );
}

function KeepHeader({ suggestionId, track }: { suggestionId: string; track: LocalTrack }) {
  const t = useT();
  const status = useKeepStatus(suggestionId);
  const online = useUi((s) => s.online);
  const saving = online ? t('similar.keepSaving') : t('similar.keepOffline');
  return (
    <div className="sheet-header">
      <Cover trackId={track.id} hasCover={track.hasCover} />
      <div className="grow">
        <div className="track-title ellipsis">{track.title}</div>
        <div className="muted small" role="status">
          {status === 'saved' && t('similar.keepSaved')}
          {status === 'saving' && saving}
        </div>
      </div>
    </div>
  );
}

/** The playlist being played first, then "New playlist" and the rest. */
function PlaylistChoices({ suggestionId, track }: { suggestionId: string; track: LocalTrack }) {
  const t = useT();
  const playlists = useLibrary((s) => s.playlists);
  const context = usePlayer((s) => s.contextInfo);
  const pending = useKeep((s) => s.pending);
  const playingId = playingPlaylistId(context, playlists);
  const playing = playlists.find((p) => p.id === playingId);
  const videoId = suggestionId.slice(SUGGESTION_PREFIX.length);

  // `track` is the saved copy once there is one, so its id is the one playlists hold.
  const contains = (pl: Playlist) =>
    pl.trackIds.includes(track.id) ||
    pending.some((p) => p.videoId === videoId && p.playlistId === pl.id);

  const createNew = async () => {
    const name = await promptDialog({
      title: t('playlists.new'),
      placeholder: t('playlists.namePlaceholder'),
      initial: '',
      confirmLabel: t('common.create'),
    });
    if (name) await useKeep.getState().createAndAdd(suggestionId, name);
  };

  const row = (pl: Playlist, featured = false) => (
    <PlaylistChoice
      key={pl.id}
      playlist={pl}
      featured={featured}
      contains={contains(pl)}
      onPick={() => void useKeep.getState().addTo(suggestionId, pl.id)}
    />
  );

  return (
    <div className="keep-list">
      {playing && row(playing, true)}
      <button className="menu-item" onClick={() => void createNew()}>
        <Plus size={20} /> {t('playlists.new')}
      </button>
      {playing && playlists.length > 1 && (
        <div className="keep-heading faint small">{t('similar.keepOthers')}</div>
      )}
      {playlists.filter((p) => p.id !== playingId).map((p) => row(p))}
    </div>
  );
}

function PlaylistChoice({
  playlist,
  featured,
  contains,
  onPick,
}: {
  playlist: Playlist;
  featured: boolean;
  contains: boolean;
  onPick: () => void;
}) {
  const t = useT();
  const tracks = useLibrary((s) => s.tracks);
  return (
    <button
      className={`menu-item${featured ? ' keep-featured' : ''}`}
      onClick={contains ? undefined : onPick}
      aria-disabled={contains || undefined}
    >
      <PlaylistArt playlist={playlist} tracks={tracks} size={40} />
      <span className="grow">
        <span className="keep-name">
          {featured ? t('similar.keepAddTo', { name: playlist.name }) : playlist.name}
        </span>
        <span className="faint small">
          {featured ? t('similar.keepPlaying') : songCount(t, playlist.trackIds.length)}
        </span>
      </span>
      {contains && <Check size={20} color="var(--accent)" aria-label={t('sheet.inPlaylist')} />}
    </button>
  );
}
