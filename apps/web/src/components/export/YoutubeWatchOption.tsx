import { useMemo } from 'react';
import { watchVideosLinks, type WatchLinks } from '../../export/youtubeWatch';
import { useT } from '../../i18n';
import { useLibrary } from '../../stores/library';
import { YtMusicLogo } from '../art/AppLogos';
import '../../exportSheet.css';

/** One button per block of videos. */
export function YoutubeWatchButtons({ links }: { links: WatchLinks['links'] }) {
  const t = useT();
  return links.map(({ url, from, to }) => (
    <a key={url} className="btn exp-open" href={url} target="_blank" rel="noreferrer">
      {links.length === 1 ? t('exp.yt.open') : t('exp.yt.block', { from, to })}
    </a>
  ));
}

/** Shortcut to listen to the playlist's YouTube videos; renders nothing if none is known. */
export function YoutubeWatchOption({ trackIds }: { trackIds: readonly string[] }) {
  const t = useT();
  const tracks = useLibrary((s) => s.tracks);
  const { links, withoutId } = useMemo(
    () => watchVideosLinks(trackIds, tracks),
    [trackIds, tracks],
  );
  if (links.length === 0) return null;
  return (
    <section className="exp-summary">
      <div className="exp-excluded-row">
        <YtMusicLogo size={36} />
        <span className="imp-option-text">
          <strong>{t('exp.yt.title')}</strong>
          <span>{t('exp.yt.hint')}</span>
        </span>
      </div>
      <YoutubeWatchButtons links={links} />
      {withoutId > 0 && (
        <p className="imp-note exp-center">{t('exp.yt.withoutId', { count: withoutId })}</p>
      )}
    </section>
  );
}
