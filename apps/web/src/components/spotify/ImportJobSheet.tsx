import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useLocation, useSearch } from 'wouter';
import { useT } from '../../i18n';
import { useImportHelp } from '../../stores/importHelp';
import { useSpotifyImport, type ImportJob } from '../../stores/spotifyImport';
import { Sheet } from '../Sheet';
import { ProgressStep } from './run/ProgressStep';
import { ResultStep } from './run/ResultStep';
import { ReviewStep } from './run/ReviewStep';

function JobBody({ job, onClose }: { job: ImportJob; onClose(): void }) {
  const [, navigate] = useLocation();
  const leave = () => {
    useSpotifyImport.getState().dismiss(job.id);
    onClose();
  };
  switch (job.status) {
    case 'waiting':
    case 'searching':
    case 'saving':
      return <ProgressStep job={job} />;
    case 'review':
      return <ReviewStep key={job.id} job={job} onDone={onClose} />;
    case 'done':
    case 'failed':
      return (
        <ResultStep
          job={job}
          onListen={(playlistId) => {
            leave();
            navigate(`/playlist/${playlistId}`);
          }}
          onAnother={() => {
            leave();
            useImportHelp.getState().show();
          }}
        />
      );
  }
}

/** A missing song can be searched for from the result, on the screen behind the sheet. */
function useCloseOnSearch(onClose: () => void): void {
  const search = useSearch();
  const initial = useRef(search);
  useEffect(() => {
    if (search !== initial.current) onClose();
  }, [search, onClose]);
}

export function ImportJobSheet({ jobId, onClose }: { jobId: string; onClose(): void }) {
  const t = useT();
  const job = useSpotifyImport((s) => s.jobs.find((j) => j.id === jobId));
  const gone = !job;
  useEffect(() => {
    if (gone) onClose();
  }, [gone, onClose]);
  useCloseOnSearch(onClose);
  if (!job) return null;
  return createPortal(
    <Sheet label={job.source.name} className="sheet dl-sheet" onClose={onClose}>
      <button
        type="button"
        className="icon-btn imp-sheet-close"
        aria-label={t('common.close')}
        onClick={onClose}
      >
        <X size={20} aria-hidden />
      </button>
      <JobBody job={job} onClose={onClose} />
    </Sheet>,
    document.body,
  );
}
