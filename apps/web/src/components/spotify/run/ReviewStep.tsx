import { useState } from 'react';
import type { TrackOutcome } from '@aske/shared/spotify/types';
import { ArrowLeft } from 'lucide-react';
import { useT } from '../../../i18n';
import { formatDuration } from '../../../lib/format';
import { useSpotifyImport, type ImportJob } from '../../../stores/spotifyImport';
import { GeneratedArt } from '../../art/GeneratedArt';
import { CandidateRow } from './CandidateRow';
import { usePreview, type Preview } from './usePreview';
import '../../../spotifyRun.css';

type Doubtful = Extract<TrackOutcome, { kind: 'doubtful' }>;

function doubtfulIndexes(job: ImportJob): number[] {
  return job.outcomes.flatMap((o, i) => (o?.kind === 'doubtful' ? [i] : []));
}

function firstOpenPosition(job: ImportJob): number {
  const indexes = doubtfulIndexes(job);
  const open = indexes.findIndex((i) => (job.outcomes[i] as Doubtful).choice === undefined);
  return open === -1 ? indexes.length : open;
}

function BackButton({ onClick }: { onClick(): void }) {
  const t = useT();
  return (
    <button type="button" className="btn sp-run-back" onClick={onClick}>
      <ArrowLeft size={18} aria-hidden /> {t('spRun.review.back')}
    </button>
  );
}

function Question({
  job,
  index,
  preview,
  onAnswer,
}: {
  job: ImportJob;
  index: number;
  preview: Preview;
  onAnswer(videoId: string | null): void;
}) {
  const t = useT();
  const track = job.source.tracks[index]!;
  const outcome = job.outcomes[index] as Doubtful;
  const artists = track.artists.join(', ');
  return (
    <>
      <div className="sp-run-box accent">
        <span className="muted small">{t('spRun.review.original')}</span>
        <div className="sp-run-row">
          <GeneratedArt seed={`${track.title}|${artists}`} kind="song" size={56} />
          <div className="sp-run-info">
            <span className="card-title">{track.title}</span>
            <span className="muted small">
              {track.durationMs > 0 ? `${artists} · ${formatDuration(track.durationMs)}` : artists}
            </span>
          </div>
        </div>
      </div>
      <h3>{t('spRun.review.question')}</h3>
      <ul className="sp-run-list">
        {outcome.candidates.slice(0, 3).map((c) => (
          <CandidateRow
            key={c.videoId}
            candidate={c}
            chosen={outcome.choice === c.videoId}
            preview={preview}
            onPick={() => onAnswer(c.videoId)}
          />
        ))}
      </ul>
      <button type="button" className="btn sp-run-main" onClick={() => onAnswer(null)}>
        {t('spRun.review.skip')}
      </button>
    </>
  );
}

function Ready({ job, onFinish }: { job: ImportJob; onFinish(): void }) {
  const t = useT();
  const answers = doubtfulIndexes(job).map((i) => (job.outcomes[i] as Doubtful).choice);
  const chosen = answers.filter((choice) => !!choice).length;
  return (
    <>
      <h2>{t('spRun.review.readyTitle')}</h2>
      <p>{t('spRun.review.readyText', { chosen, skipped: answers.length - chosen })}</p>
      <button type="button" className="btn primary sp-run-main" onClick={onFinish}>
        {t('spRun.review.finish')}
      </button>
    </>
  );
}

interface ReviewStepProps {
  job: ImportJob;
  onDone(): void;
  /** Where "back" goes from the first question; without it the button is hidden there. */
  onBack?(): void;
}

export function ReviewStep({ job, onDone, onBack }: ReviewStepProps) {
  const t = useT();
  const preview = usePreview();
  const [position, setPosition] = useState(() => firstOpenPosition(job));
  const indexes = doubtfulIndexes(job);
  const index = indexes[position];

  const go = (to: number) => {
    preview.stop();
    setPosition(to);
  };
  const answer = (videoId: string | null) => {
    if (index === undefined) return;
    useSpotifyImport.getState().choose(job.id, index, videoId);
    go(position + 1);
  };
  const finish = () => {
    preview.stop();
    // The store reports a failed save itself and leaves the job as 'failed'.
    void useSpotifyImport.getState().confirmReview(job.id);
    onDone();
  };
  const back = position > 0 ? () => go(position - 1) : onBack;

  return (
    <section className="sp-run">
      {back && <BackButton onClick={back} />}
      <p>{t('spRun.review.intro', { count: indexes.length })}</p>
      {index === undefined ? (
        <Ready job={job} onFinish={finish} />
      ) : (
        <>
          <h2>{t('spRun.review.counter', { n: position + 1, total: indexes.length })}</h2>
          <Question job={job} index={index} preview={preview} onAnswer={answer} />
        </>
      )}
    </section>
  );
}
