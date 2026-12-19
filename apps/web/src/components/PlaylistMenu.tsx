import { useState } from 'react';
import { useLocation } from 'wouter';
import {
  ArrowRightLeft,
  Folder as FolderIcon,
  FolderMinus,
  Library,
  LibraryBig,
  Merge,
  Pencil,
  Pin,
  PinOff,
  RefreshCw,
  Send,
  Share2,
  Trash2,
} from 'lucide-react';
import type { Playlist } from '@aske/shared';
import { hubAvailable } from '../hub/client';
import { useT, type Translate } from '../i18n';
import { useLibrary } from '../stores/library';
import { useParcel } from '../stores/parcel';
import { useWorkerFeature } from '../stores/workerFeatures';
import { useSpotifyImport } from '../stores/spotifyImport';
import { toast } from '../stores/ui';
import { ExportSheet } from './export/ExportSheet';
import { SharePlaylistSheet } from './SharePlaylistSheet';
import { MergeSheet } from './MergeSheet';
import {
  CoverItems,
  deletePlaylistFlow,
  FolderPickSheet,
  MergePickSheet,
  renamePlaylistFlow,
} from './PlaylistMenuParts';
import { PlaylistArt } from './PlaylistArt';
import { Sheet } from './Sheet';

async function toggleHidden(playlist: Playlist, t: Translate): Promise<void> {
  const hide = !playlist.hiddenFromLibrary;
  await useLibrary.getState().setPlaylistHidden(playlist.id, hide);
  // The action reverts and reports failures itself without rethrowing, so ask the store.
  const now = useLibrary.getState().playlists.find((p) => p.id === playlist.id);
  if (!now || !!now.hiddenFromLibrary !== hide) return;
  toast(t(hide ? 'scope.hiddenToast' : 'scope.shownToast', { name: playlist.name }));
}

function HideItem({ playlist, onClose }: { playlist: Playlist; onClose: () => void }) {
  const t = useT();
  const hidden = !!playlist.hiddenFromLibrary;
  const supported = useWorkerFeature('hidePlaylists');
  // An already hidden playlist keeps «Devolver» so nobody is left with it stuck.
  if (!supported && !hidden) return null;
  return (
    <button
      className="menu-item"
      onClick={() => {
        onClose();
        void toggleHidden(playlist, t);
      }}
    >
      {hidden ? <LibraryBig size={20} /> : <Library size={20} />}
      <span>
        {t(hidden ? 'scope.show' : 'scope.hide')}
        {!hidden && (
          <span className="faint small" style={{ display: 'block' }}>
            {t('scope.hideHint')}
          </span>
        )}
      </span>
    </button>
  );
}

async function bringNewSongs(
  playlistId: string,
  t: Translate,
  navigate: (to: string) => void,
): Promise<void> {
  // Reading the playlist from Spotify takes a few seconds.
  toast(t('spAccess.refresh.checking'));
  try {
    const result = await useSpotifyImport.getState().refreshPlaylist(playlistId);
    if (result === 'needs_file')
      return navigate(`/spotify?refresh=${encodeURIComponent(playlistId)}`);
    toast(t(`spAccess.refresh.${result}`), result === 'unknown' ? 'error' : undefined);
  } catch (err) {
    console.error('Could not bring the new songs from Spotify', err);
    toast(t('spAccess.refresh.failed'), 'error');
  }
}

function RefreshItem({ playlist, onClose }: { playlist: Playlist; onClose: () => void }) {
  const t = useT();
  const [, navigate] = useLocation();
  const imported = useSpotifyImport((s) => s.originIds.includes(playlist.id));
  if (!imported) return null;
  return (
    <button
      className="menu-item"
      onClick={() => {
        onClose();
        void bringNewSongs(playlist.id, t, navigate);
      }}
    >
      <RefreshCw size={20} /> {t('spAccess.refresh.action')}
    </button>
  );
}

type Step = 'main' | 'folders' | 'merge' | 'share' | 'export';

/** The «…» sheet of a playlist. */
export function PlaylistMenu({ playlist, onClose }: { playlist: Playlist; onClose: () => void }) {
  const [step, setStep] = useState<Step>('main');
  const [mergeWith, setMergeWith] = useState<string | null>(null);

  const moveTo = (folderId: string | null) => {
    onClose();
    void useLibrary.getState().movePlaylist(playlist.id, folderId);
  };

  if (mergeWith) {
    return <MergeSheet targetId={playlist.id} sourceId={mergeWith} onClose={onClose} />;
  }
  if (step === 'folders') {
    return <FolderPickSheet playlist={playlist} onMove={moveTo} onClose={onClose} />;
  }
  if (step === 'share') return <SharePlaylistSheet playlist={playlist} onClose={onClose} />;
  if (step === 'export') return <ExportSheet playlist={playlist} onClose={onClose} />;
  if (step === 'merge') {
    return <MergePickSheet playlist={playlist} onPick={setMergeWith} onClose={onClose} />;
  }
  return (
    <PlaylistMainSheet
      playlist={playlist}
      onStep={setStep}
      onMoveOut={() => moveTo(null)}
      onClose={onClose}
    />
  );
}

function PlaylistMainSheet({
  playlist,
  onStep,
  onMoveOut,
  onClose,
}: {
  playlist: Playlist;
  onStep: (step: Step) => void;
  onMoveOut: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const [, navigate] = useLocation();
  const playlists = useLibrary((s) => s.playlists);
  const tracks = useLibrary((s) => s.tracks);
  const pinned = playlist.pinnedAt != null;
  const togglePin = () => {
    onClose();
    void useLibrary.getState().setPlaylistPinned(playlist.id, !pinned);
  };

  return (
    <Sheet onClose={onClose} label={playlist.name}>
      <div className="sheet-header">
        <PlaylistArt playlist={playlist} tracks={tracks} size={48} />
        <div className="grow">
          <div className="track-title">{playlist.name}</div>
        </div>
      </div>
      <button className="menu-item" onClick={() => void renamePlaylistFlow(playlist, t, onClose)}>
        <Pencil size={20} /> {t('playlists.rename')}
      </button>
      <button className="menu-item" onClick={togglePin}>
        {pinned ? <PinOff size={20} /> : <Pin size={20} />} {t(pinned ? 'pin.unpin' : 'pin.pin')}
      </button>
      <RefreshItem playlist={playlist} onClose={onClose} />
      <HideItem playlist={playlist} onClose={onClose} />
      <button className="menu-item" onClick={() => onStep('folders')}>
        <FolderIcon size={20} /> {t('playlists.moveToFolder')}
      </button>
      {playlist.folderId && (
        <button className="menu-item" onClick={onMoveOut}>
          <FolderMinus size={20} /> {t('playlists.moveOut')}
        </button>
      )}
      {playlists.length > 1 && (
        <button className="menu-item" onClick={() => onStep('merge')}>
          <Merge size={20} /> {t('playlists.merge')}
        </button>
      )}
      {hubAvailable() && (
        <>
          <button
            className="menu-item"
            onClick={() => {
              onClose();
              void useParcel.getState().sendPlaylists([playlist.id]);
            }}
          >
            <Send size={20} /> {t('parcel.sendSelected')}
          </button>
          <button className="menu-item" onClick={() => onStep('share')}>
            <Share2 size={20} /> {t('share.button')}
          </button>
        </>
      )}
      {playlist.trackIds.length > 0 && (
        <button className="menu-item" onClick={() => onStep('export')}>
          <ArrowRightLeft size={20} /> {t('exp.menu')}
        </button>
      )}
      <CoverItems playlist={playlist} onClose={onClose} />
      <button
        className="menu-item danger"
        onClick={() => void deletePlaylistFlow(playlist, t, navigate, onClose)}
      >
        <Trash2 size={20} /> {t('playlists.delete')}
      </button>
    </Sheet>
  );
}
