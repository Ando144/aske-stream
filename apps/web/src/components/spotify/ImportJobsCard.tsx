import { useCallback, useState } from 'react';
import { X } from 'lucide-react';
import { useT, type Translate } from '../../i18n';
import { isNative } from '../../native/platform';
import { importCardState, pendingReview, type ImportCardState } from '../../spotify/jobs';
import { useSpotifyImport, type ImportJob } from '../../stores/spotifyImport';
import { confirmDialog } from '../../stores/ui';
import { GeneratedArt } from '../art/GeneratedArt';
import { ImportJobSheet } from './ImportJobSheet';
import '../../spotifyRun.css';

function statusLines(t: Translate, job: ImportJob, state: ImportCardState): string[] {
  switch (state.kind) {
    case 'waiting':
      return [t('imp.job.waiting')];
    case 'searching':
      return [
        t('imp.job.searching', { n: Math.min(state.done + 1, state.total), total: state.total }),
      ];
    case 'review':
      // Once every doubt is answered the job still waits for the final confirmation.
      return [t('imp.job.review', { count: pendingReview(job).length || state.count })];
    case 'saving':
      return [t('imp.job.saving')];
    case 'failed':
      return [t('imp.job.failed')];
    case 'done':
      return [
        t('imp.job.done', { count: state.brought }),
        ...(state.missing > 0 ? [t('imp.job.missing', { count: state.missing })] : []),
        ...(state.failedSearches > 0 ? [t('imp.job.searchFailed')] : []),
      ];
  }
}

async function confirmCancel(t: Translate, job: ImportJob): Promise<void> {
  const message = t('spRun.progress.cancelConfirm', { name: job.source.name });
  if (!(await confirmDialog(message, t('spRun.progress.cancelYes'), true))) return;
  useSpotifyImport.getState().cancel(job.id);
}

function CloseButton({ label, onClick }: { label: string; onClick(): void }) {
  return (
    <button type="button" className="icon-btn" aria-label={label} onClick={onClick}>
      <X size={20} aria-hidden />
    </button>
  );
}

function CardActions({ job, state, onOpen }: CardProps & { state: ImportCardState }) {
  const t = useT();
  switch (state.kind) {
    case 'review':
      return (
        <button type="button" className="btn primary small" onClick={onOpen}>
          {t('imp.job.choose')}
        </button>
      );
    case 'done':
    case 'failed':
      return (
        <>
          <button type="button" className="btn small" onClick={onOpen}>
            {t('imp.job.see')}
          </button>
          <CloseButton
            label={t('common.close')}
            onClick={() => useSpotifyImport.getState().dismiss(job.id)}
          />
        </>
      );
    case 'waiting':
    case 'searching':
      return <CloseButton label={t('imp.job.cancel')} onClick={() => void confirmCancel(t, job)} />;
    case 'saving':
      return null;
  }
}

function SearchBar({ done, total }: { done: number; total: number }) {
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div
      className="sp-run-bar imp-card-bar"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
    >
      <div style={{ width: `${percent}%` }} />
    </div>
  );
}

interface CardProps {
  job: ImportJob;
  onOpen(): void;
}

function JobCard({ job, onOpen }: CardProps) {
  const t = useT();
  const state = importCardState(job);
  return (
    <li className="imp-card">
      <div className="imp-card-row">
        <button type="button" className="imp-card-open" onClick={onOpen}>
          <GeneratedArt seed={job.source.name} kind="playlist" size={46} />
          <span className="sp-run-info">
            <span className="imp-card-name">{job.source.name}</span>
            {statusLines(t, job, state).map((line) => (
              <span key={line} className="muted small">
                {line}
              </span>
            ))}
          </span>
        </button>
        <CardActions job={job} state={state} onOpen={onOpen} />
      </div>
      {state.kind === 'searching' && <SearchBar done={state.done} total={state.total} />}
    </li>
  );
}

/** Playlists being brought from Spotify, one card each, with their sheet. */
export function ImportJobsCard() {
  const jobs = useSpotifyImport((s) => s.jobs);
  const [openId, setOpenId] = useState<string | null>(null);
  const close = useCallback(() => setOpenId(null), []);
  if (!isNative || jobs.length === 0) return null;
  return (
    <>
      <ul className="imp-cards">
        {jobs.map((job) => (
          <JobCard key={job.id} job={job} onOpen={() => setOpenId(job.id)} />
        ))}
      </ul>
      {openId && <ImportJobSheet key={openId} jobId={openId} onClose={close} />}
    </>
  );
}
