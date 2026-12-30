import { type ReactNode } from 'react';
import { useT } from '../../i18n';
import { songOutLinks, type SongToShare } from '../../share/outLinks';
import { shareOut } from '../../share/shareOut';
import { toast, useUi } from '../../stores/ui';
import { SpotifyLogo, YtMusicLogo } from '../art/AppLogos';
import { Sheet } from '../Sheet';
import { SongThumb } from '../SongThumb';
import '../../socialCovers.css';
import { countFeature } from '../../telemetry/usage';

function ShareButton({ logo, label, url }: { logo: ReactNode; label: string; url: string }) {
  const t = useT();
  const song = useUi((s) => s.songShare);

  const send = async () => {
    if (!song) return;
    const { title, artist } = song;
    const text = artist.trim()
      ? t('shareOut.text', { title, artist })
      : t('shareOut.textNoArtist', { title });
    try {
      const outcome = await shareOut({ text, url });
      if (outcome === 'dismissed') return;
      countFeature('share');
      if (outcome === 'copied') toast(t('share.copied'));
      useUi.getState().closeSongShare();
    } catch (err) {
      console.error('Could not share the song link', err);
      toast(t('shareOut.failed'), 'error');
    }
  };

  return (
    <button className="btn" onClick={() => void send()}>
      <span aria-hidden="true">{logo}</span>
      {label}
    </button>
  );
}

function SongShare({ song }: { song: SongToShare }) {
  const t = useT();
  const close = useUi((s) => s.closeSongShare);
  const links = songOutLinks(song);
  return (
    <Sheet onClose={close} label={t('shareOut.title')}>
      <div className="sheet-header">
        <SongThumb videoId={song.videoId} title={song.title} artist={song.artist} />
        <div className="grow">
          <div className="faint small">{t('shareOut.title')}</div>
          <div className="track-title">{song.title}</div>
          <div className="muted small ellipsis">{song.artist}</div>
        </div>
      </div>
      <div className="sheet-body share-song-buttons">
        <ShareButton
          logo={<YtMusicLogo size={22} />}
          label={t(links.youtubeIsSearch ? 'shareOut.youtubeSearch' : 'shareOut.youtube')}
          url={links.youtube}
        />
        <ShareButton
          logo={<SpotifyLogo size={22} />}
          label={t('shareOut.spotify')}
          url={links.spotify}
        />
        <p className="faint small">{t('shareOut.spotifyHint')}</p>
        {links.youtubeIsSearch && <p className="faint small">{t('shareOut.searchHint')}</p>}
      </div>
    </Sheet>
  );
}

/** Global sheet to send a song to someone without Aske Stream. */
export function ShareSongSheet() {
  const song = useUi((s) => s.songShare);
  return song ? <SongShare song={song} /> : null;
}
