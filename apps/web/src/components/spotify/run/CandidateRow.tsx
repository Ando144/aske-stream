import type { Candidate } from '@aske/shared/spotify/types';
import { Check, ExternalLink, LoaderCircle, Pause, Play } from 'lucide-react';
import { useT } from '../../../i18n';
import { formatTime } from '../../../lib/format';
import { SongThumb } from '../../SongThumb';
import type { Preview } from './usePreview';

interface CandidateRowProps {
  candidate: Candidate;
  chosen: boolean;
  preview: Preview;
  onPick(): void;
}

function PreviewButton({ candidate, preview }: Pick<CandidateRowProps, 'candidate' | 'preview'>) {
  const t = useT();
  const status = preview.active?.videoId === candidate.videoId ? preview.active.status : null;
  const key = status ? 'spRun.preview.pause' : 'spRun.preview.play';
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={t(key, { title: candidate.title })}
      onClick={() => preview.toggle(candidate.videoId)}
    >
      {status === 'loading' ? (
        <LoaderCircle size={24} className="spin" aria-hidden />
      ) : status === 'playing' ? (
        <Pause size={24} aria-hidden />
      ) : (
        <Play size={24} aria-hidden />
      )}
    </button>
  );
}

export function CandidateRow({ candidate, chosen, preview, onPick }: CandidateRowProps) {
  const t = useT();
  const { videoId, title, author, durationSec, thumbnail } = candidate;
  const loading = preview.active?.videoId === videoId && preview.active.status === 'loading';
  return (
    <li className={chosen ? 'sp-run-box accent' : 'sp-run-box'}>
      <div className="sp-run-row">
        <SongThumb videoId={videoId} src={thumbnail || undefined} title={title} size={56} />
        <div className="sp-run-info">
          <span className="card-title">{title}</span>
          <span className="muted small">
            {durationSec ? `${author} · ${formatTime(durationSec)}` : author}
          </span>
        </div>
        <PreviewButton candidate={candidate} preview={preview} />
      </div>
      {loading && (
        <p className="muted small" role="status">
          {t('spRun.preview.loading')}
        </p>
      )}
      {preview.failed.has(videoId) && (
        <div className="sp-run-failed">
          <p className="muted small">{t('spRun.preview.failed')}</p>
          <a
            className="btn small"
            href={`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink size={16} aria-hidden /> {t('spRun.preview.youtube')}
          </a>
        </div>
      )}
      <button type="button" className="btn primary sp-run-main" onClick={onPick}>
        {chosen && <Check size={18} aria-hidden />} {t('spRun.review.this')}
      </button>
    </li>
  );
}
