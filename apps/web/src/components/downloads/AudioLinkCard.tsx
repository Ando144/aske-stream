import { useEffect, useState } from 'react';
import { Download, LoaderCircle } from 'lucide-react';
import { Link } from 'wouter';
import type { AudioSite } from '@aske/shared/audioLinks';
import { findInLibrary } from '../../downloads/imports';
import { useT } from '../../i18n';
import { readAudioLinkInfo } from '../../native/downloader';
import { isNative } from '../../native/platform';
import { sharedNoticeKey } from '../../share/sharedNotice';
import { useDownloads } from '../../stores/downloads';
import { useLibrary } from '../../stores/library';
import { toast } from '../../stores/ui';
import { useWorkerFeature } from '../../stores/workerFeatures';
import { SongThumb } from '../SongThumb';

export interface AudioLinkRef {
  site: AudioSite;
  url: string;
}

const SITE_NAMES: Record<AudioSite, string> = { soundcloud: 'SoundCloud', bandcamp: 'Bandcamp' };

type Info = { title: string; author: string } | null | undefined;

/** `undefined` while the phone reads the link; `null` if it could not. Only on the phone. */
function useAudioInfo(url: string): Info {
  const [info, setInfo] = useState<Info>(undefined);
  useEffect(() => {
    if (!isNative) return;
    let alive = true;
    void readAudioLinkInfo(url).then((found) => {
      if (alive) setInfo(found);
    });
    return () => {
      alive = false;
    };
  }, [url]);
  return isNative ? info : null;
}

function useQueueAudio(link: AudioLinkRef, info: Info, onQueued: () => void) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const queue = async () => {
    setBusy(true);
    try {
      const item = {
        videoId: link.url,
        title: info?.title ?? '',
        author: info?.author ?? '',
        source: link.site,
        url: link.url,
      };
      const queued = await useDownloads.getState().enqueue([item], { quiet: true });
      toast(t(sharedNoticeKey(queued, link.url, useDownloads.getState().jobs)));
      onQueued();
    } catch (err) {
      console.error('Could not queue the link', err);
      toast(t('dl.linkFailed'), 'error');
      setBusy(false);
    }
  };
  return { busy, queue };
}

/**
 * A SoundCloud/Bandcamp song: its title and a button to download it on the phone.
 * On the web there is nothing to download with, so it only says where to do it.
 */
export function AudioLinkCard({
  link,
  onQueued,
  size = 48,
}: {
  link: AudioLinkRef;
  onQueued: () => void;
  size?: number;
}) {
  const t = useT();
  const info = useAudioInfo(link.url);
  const inLibrary = useLibrary(() => !!findInLibrary(link.url));
  const workerReady = useWorkerFeature('audioSites');
  const { busy, queue } = useQueueAudio(link, info, onQueued);
  const title = info?.title ?? SITE_NAMES[link.site];

  return (
    <div className="row" style={{ gap: 12, alignItems: 'center' }}>
      <SongThumb title={title} artist={info?.author} size={size} className="cover" />
      <div className="grow" aria-live="polite">
        <div className="card-title">{title}</div>
        {info?.author && <div className="muted small">{info.author}</div>}
        <div className="muted small ellipsis">{SITE_NAMES[link.site]}</div>
        {!isNative && <div className="muted small">{t('downloads.audioLink.phoneOnly')}</div>}
        {isNative && !workerReady && !inLibrary && (
          <div className="muted small">
            {t('oldWorker.linkNeedsUpdate')}{' '}
            <Link href="/settings/library">{t('oldWorker.linkOpenSettings')}</Link>
          </div>
        )}
        {inLibrary && <span className="pill auto">{t('dl.inLibrary')}</span>}
      </div>
      {isNative && workerReady && !inLibrary && (
        <button
          type="button"
          className="btn primary small"
          disabled={busy}
          onClick={() => void queue()}
        >
          {busy ? <LoaderCircle size={16} className="spin" /> : <Download size={16} aria-hidden />}
          {t('shareIn.download')}
        </button>
      )}
    </div>
  );
}
