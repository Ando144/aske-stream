import { useEffect, useState } from 'react';
import { loadPosterFonts, toPng } from '../../draw/canvas';
import { drawMonthPoster, posterContent, posterCopy, type PosterArt } from '../../draw/monthPoster';
import { t, useI18n, useT, type Language } from '../../i18n';
import { findTrackByTitle } from '../../lib/trackLookup';
import { shareImage } from '../../share/shareImage';
import { periodRange, type RecapPeriod } from '../../stats/recap';
import { resolveCoverDataUrl } from '../../storage/media';
import { useLibrary } from '../../stores/library';
import { useStats } from '../../stores/stats';
import { toast } from '../../stores/ui';
import { Sheet } from '../Sheet';
import '../../poster.css';

type Poster =
  | { state: 'loading' }
  | { state: 'empty' }
  | { state: 'failed' }
  | { state: 'ready'; blob: Blob; url: string; alt: string };

/** The cover of a library song, or nothing: then the poster draws its own. */
async function loadArt(song: { title: string; artist: string }): Promise<PosterArt | undefined> {
  const track = findTrackByTitle(useLibrary.getState().tracks, song.title, song.artist);
  if (!track?.hasCover) return undefined;
  // As a data: URL, so a cover from another server does not block the export.
  const url = await resolveCoverDataUrl(track);
  if (!url) return undefined;
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch (err) {
    console.error('Could not read the cover for the poster', err);
    return undefined;
  }
  return { image, width: image.naturalWidth, height: image.naturalHeight };
}

async function makePoster(
  period: RecapPeriod & { kind: 'month' },
  language: Language,
): Promise<{ blob: Blob; alt: string } | null> {
  const { recap } = await useStats.getState().loadInsights(period);
  const content = posterContent(recap, period.year, period.month);
  if (!content) return null;
  const copy = posterCopy(content, t, language);
  const art = content.song ? await loadArt(content.song) : undefined;
  await loadPosterFonts();
  const blob = await toPng((ctx) => drawMonthPoster(ctx, content, copy, art));
  return { blob, alt: copy.alt };
}

/** The picture is made once: what is seen is exactly the file that gets shared. */
function usePoster(year: number, month: number): Poster {
  const language = useI18n((s) => s.language);
  const [poster, setPoster] = useState<Poster>({ state: 'loading' });

  useEffect(() => {
    let stale = false;
    let url: string | null = null;
    setPoster({ state: 'loading' });
    makePoster({ kind: 'month', year, month }, language)
      .then((made) => {
        if (stale) return;
        if (!made) return setPoster({ state: 'empty' });
        url = URL.createObjectURL(made.blob);
        setPoster({ state: 'ready', url, ...made });
      })
      .catch((err) => {
        console.error('Could not draw the poster', err);
        if (!stale) setPoster({ state: 'failed' });
      });
    return () => {
      stale = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [year, month, language]);

  return poster;
}

function PosterPreview({ poster, unfinished }: { poster: Poster; unfinished: boolean }) {
  const tr = useT();
  if (poster.state === 'loading') return <p className="muted">{tr('poster.loading')}</p>;
  if (poster.state === 'empty') return <p className="muted">{tr('poster.empty')}</p>;
  if (poster.state === 'failed') return <p className="error-text">{tr('poster.err.draw')}</p>;
  return (
    <>
      <img className="poster-preview" src={poster.url} alt={poster.alt} />
      {unfinished && <p className="muted small">{tr('poster.unfinished')}</p>}
    </>
  );
}

function ShareButton({ blob, fileName }: { blob: Blob; fileName: string }) {
  const tr = useT();
  const [sharing, setSharing] = useState(false);

  const share = async () => {
    setSharing(true);
    try {
      if ((await shareImage(blob, fileName)) === 'downloaded') toast(tr('poster.downloaded'));
    } catch (err) {
      console.error('Could not share the poster', err);
      toast(tr('poster.err.share'), 'error');
    } finally {
      setSharing(false);
    }
  };

  return (
    <button className="btn primary" disabled={sharing} onClick={share}>
      {tr('poster.share')}
    </button>
  );
}

export function PosterSheet({
  year,
  month,
  onClose,
}: {
  year: number;
  month: number;
  onClose: () => void;
}) {
  const tr = useT();
  const poster = usePoster(year, month);
  const unfinished = periodRange({ kind: 'month', year, month }).to > Date.now();
  const fileName = `aske-stream-${year}-${String(month).padStart(2, '0')}.png`;

  return (
    <Sheet onClose={onClose} label={tr('poster.title')}>
      <div className="poster-sheet">
        <h2 className="section-title">{tr('poster.title')}</h2>
        <PosterPreview poster={poster} unfinished={unfinished} />
        <div className="poster-actions">
          {poster.state === 'ready' && <ShareButton blob={poster.blob} fileName={fileName} />}
          <button className="btn" onClick={onClose}>
            {tr('poster.close')}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
