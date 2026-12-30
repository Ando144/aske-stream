import { useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, ChevronLeft, LoaderCircle } from 'lucide-react';
import { useLocation } from 'wouter';
import type { HubSong, SharedList } from '@aske/shared/hub';
import { SpotifyLogo, YtMusicLogo } from '../components/art/AppLogos';
import { SongMosaic } from '../components/art/SongMosaic';
import { YoutubeWatchButtons } from '../components/export/YoutubeWatchOption';
import { SongRows } from '../components/send/ParcelSheet';
import { watchLinksForIds } from '../export/youtubeWatch';
import { songCount, useI18n, useT } from '../i18n';
import { getSharedList } from '../hub/client';
import { hubErrorText } from '../hub/errors';
import { splitByLibrary } from '../hub/sharedList';
import { isNative } from '../native/platform';
import { songOutLinks } from '../share/outLinks';
import { useDownloads } from '../stores/downloads';
import { useLibrary } from '../stores/library';
import { toast } from '../stores/ui';

type Loaded = { list: SharedList } | { error: string } | null;

function useSharedList(id: string): Loaded {
  const [loaded, setLoaded] = useState<{ id: string; value: Loaded } | null>(null);
  useEffect(() => {
    let cancelled = false;
    getSharedList(id)
      .then((list) => !cancelled && setLoaded({ id, value: { list } }))
      .catch((err) => !cancelled && setLoaded({ id, value: { error: hubErrorText(err) } }));
    return () => {
      cancelled = true;
    };
  }, [id]);
  return loaded?.id === id ? loaded.value : null;
}

function DownloadAction({ list, missingCount }: { list: SharedList; missingCount: number }) {
  const t = useT();
  const [busy, setBusy] = useState(false);

  if (!isNative) return <p className="muted small">{t('shared.webOnly')}</p>;

  const download = async () => {
    setBusy(true);
    try {
      // Songs already in the library are skipped by the queue, but still land in the playlist.
      await useDownloads.getState().enqueue(
        list.songs.map((s) => ({ videoId: s.videoId, title: s.title, author: s.artist })),
        { playlistName: list.name },
      );
      if (missingCount === 0) toast(t('shared.nothingToDownload'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <button className="btn primary" disabled={busy} onClick={() => void download()}>
      {busy ? <LoaderCircle size={16} className="spin" /> : <ArrowDownToLine size={16} />}
      {t('shared.download')}
    </button>
  );
}

/** Listen to one song outside Aske, for people who do not have it. */
function SongOutLinks({ song }: { song: HubSong }) {
  const t = useT();
  const { youtube, spotify } = songOutLinks(song);
  const links = [
    { url: youtube, label: t('shared.openYoutube', { title: song.title }), Logo: YtMusicLogo },
    { url: spotify, label: t('shared.openSpotify', { title: song.title }), Logo: SpotifyLogo },
  ];
  return (
    <div className="social-out">
      {links.map(({ url, label, Logo }) => (
        <a key={url} href={url} target="_blank" rel="noreferrer" aria-label={label} title={label}>
          <Logo size={28} />
        </a>
      ))}
    </div>
  );
}

function ListDetails({ list, readOnly }: { list: SharedList; readOnly: boolean }) {
  const t = useT();
  const language = useI18n((s) => s.language);
  const tracks = useLibrary((s) => s.tracks);
  const split = useMemo(() => splitByLibrary(list.songs, tracks), [list.songs, tracks]);
  return (
    <>
      <div className="muted small">{t('shared.title')}</div>
      <header className="page-header social-shared-header">
        <SongMosaic songs={list.songs} seed={list.name} size={120} />
        <h1>{list.name}</h1>
      </header>
      <div className="muted small">{songCount(t, list.songs.length)}</div>
      {!readOnly && split.have.length > 0 && (
        <div className="muted small">{t('shared.have', { count: split.have.length })}</div>
      )}
      <div className="faint small">
        {t('shared.expires', { date: new Date(list.expiresAt).toLocaleDateString(language) })}
      </div>
      <div className="social-shared">
        <p className="muted small">{t('shared.openHint')}</p>
        <div className="social-watch">
          <YoutubeWatchButtons links={watchLinksForIds(list.songs.map((s) => s.videoId))} />
        </div>
        <SongRows songs={list.songs} actions={(song) => <SongOutLinks song={song} />} />
      </div>
    </>
  );
}

/** A playlist someone shared with a link. `readOnly` is used before the app is set up. */
export function SharedListView({
  id,
  onStart,
}: {
  id: string;
  /** Set before the app is configured: shows «Start using Aske Stream» instead of downloads. */
  onStart?: () => void;
}) {
  const t = useT();
  const [, navigate] = useLocation();
  const loaded = useSharedList(id);
  const readOnly = onStart !== undefined;
  const tracks = useLibrary((s) => s.tracks);

  return (
    <div className="page">
      {!readOnly && (
        <button
          className="icon-btn"
          onClick={() => navigate('/playlists')}
          aria-label={t('shared.back')}
        >
          <ChevronLeft size={24} />
        </button>
      )}
      {loaded === null && (
        <p className="muted">
          <LoaderCircle size={16} className="spin" /> {t('shared.loading')}
        </p>
      )}
      {loaded && 'error' in loaded && <p className="error-text">{loaded.error}</p>}
      {loaded && 'list' in loaded && (
        <>
          <ListDetails list={loaded.list} readOnly={readOnly} />
          <div className="shared-list-actions">
            {readOnly ? (
              <button className="btn primary" onClick={onStart}>
                {t('shared.start')}
              </button>
            ) : (
              <DownloadAction
                list={loaded.list}
                missingCount={splitByLibrary(loaded.list.songs, tracks).missing.length}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
