import { jobProgress } from '../../../spotify/jobs';
import { useT, type Translate } from '../../../i18n';
import { useSpotifyImport, type ImportJob } from '../../../stores/spotifyImport';
import { confirmDialog } from '../../../stores/ui';
import { GeneratedArt } from '../../art/GeneratedArt';
import '../../../spotifyRun.css';

function statusText(t: Translate, job: ImportJob, done: number, total: number): string {
  if (job.status === 'waiting') return t('spRun.progress.waiting');
  if (job.status === 'searching') {
    return t('spRun.progress.searching', { n: Math.min(done + 1, total), total });
  }
  return t('spRun.progress.saving');
}

async function confirmCancel(t: Translate, job: ImportJob): Promise<void> {
  const message = t('spRun.progress.cancelConfirm', { name: job.source.name });
  if (!(await confirmDialog(message, t('spRun.progress.cancelYes'), true))) return;
  useSpotifyImport.getState().cancel(job.id);
}

export function ProgressStep({ job }: { job: ImportJob }) {
  const t = useT();
  const next = useSpotifyImport(
    (s) => s.jobs.filter((j) => j.id !== job.id && j.status === 'waiting').length,
  );
  const { done, total } = jobProgress(job);
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <section className="sp-run">
      <div className="sp-run-head">
        <GeneratedArt seed={job.source.name} kind="playlist" size={56} />
        <div className="sp-run-info">
          <h2>{job.source.name}</h2>
        </div>
      </div>
      <h3 role="status">{statusText(t, job, done, total)}</h3>
      <div
        className="sp-run-bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
      >
        <div style={{ width: `${percent}%` }} />
      </div>
      {done < total && <p className="muted">{t('spRun.progress.left', { count: total - done })}</p>}
      {next > 0 && <p className="muted">{t('spRun.progress.next', { count: next })}</p>}
      <p>{t('spRun.progress.text')}</p>
      {/* A save cannot be undone halfway, so there is nothing to cancel by then. */}
      {(job.status === 'waiting' || job.status === 'searching') && (
        <button
          type="button"
          className="btn sp-run-main"
          onClick={() => void confirmCancel(t, job)}
        >
          {t('spRun.progress.cancel')}
        </button>
      )}
    </section>
  );
}
