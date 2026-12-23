import { CircleAlert, RotateCcw, Settings } from 'lucide-react';
import { summarizeQueue, type QueueSummary } from '../../downloads/queueSummary';
import { useT } from '../../i18n';
import { useDownloads, type DownloadJob } from '../../stores/downloads';
import { SongThumb } from '../SongThumb';
import { BatteryHint } from './BatteryHint';
import { statusText } from './DownloadQueue';
import { NetworkBanner } from './NetworkBanner';
import { YoutubeBrokenNotice } from './YoutubeBrokenNotice';

interface Actions {
  onSeeQueue: () => void;
  onOpenSettings: () => void;
}

function EngineNotice({ onOpenSettings }: { onOpenSettings: () => void }) {
  const t = useT();
  const broken = useDownloads((s) => s.engine.status === 'error');
  if (!broken) return null;
  return (
    <div className="banner dlh-engine" role="alert">
      <CircleAlert size={20} aria-hidden />
      <div className="grow small">{t('dlh.engineProblem')}</div>
      <button type="button" className="btn small" onClick={onOpenSettings}>
        <Settings size={16} aria-hidden /> {t('dlh.settings')}
      </button>
    </div>
  );
}

function ActiveCard(props: { job: DownloadJob; count: number; onSee: () => void }) {
  const t = useT();
  const { job } = props;
  const network = useDownloads((s) => s.waitingNetwork);
  const pairing = useDownloads((s) => s.waitingPairing);
  return (
    <div className="dlh-card dlh-col">
      <div className="dlh-sec">
        <span>{t('dlh.queue.title', { count: props.count })}</span>
        <button type="button" className="dlh-action" onClick={props.onSee}>
          {t('dlh.queue.see')}
        </button>
      </div>
      <div className="dlh-row">
        <SongThumb
          src={job.thumbnail}
          videoId={job.source ? undefined : job.videoId}
          title={job.title}
          artist={job.author}
          size={46}
          className="dlh-art"
        />
        <div className="dlh-info">
          <div className="dlh-title ellipsis">{job.title}</div>
          <div className="dlh-bar" aria-hidden>
            <div style={{ width: `${job.progress}%` }} />
          </div>
          <div className="muted small">{statusText(t, job, { network, pairing })}</div>
        </div>
      </div>
    </div>
  );
}

function FailedLine({ count, onSee }: { count: number; onSee: () => void }) {
  const t = useT();
  return (
    <div className="dlh-card dlh-failed">
      <CircleAlert size={20} className="error-text" aria-hidden />
      <span className="dlh-info small">{t('dlh.queue.failed', { count })}</span>
      <button
        type="button"
        className="btn small"
        onClick={() => useDownloads.getState().retryFailed()}
      >
        <RotateCcw size={16} aria-hidden /> {t('dl.retryAll')}
      </button>
      <button type="button" className="dlh-action" onClick={onSee}>
        {t('dlh.queue.see')}
      </button>
    </div>
  );
}

/** Canceled or skipped songs have no card of their own, but must stay reachable. */
function OtherFinished(props: { summary: QueueSummary; total: number; onSee: () => void }) {
  const t = useT();
  const { active, failed, recent } = props.summary;
  if (props.total === 0 || active.length || failed.length || recent.length) return null;
  return (
    <div className="dlh-sec">
      <span>{t('dl.finishedTitle', { count: props.total })}</span>
      <button type="button" className="dlh-action" onClick={props.onSee}>
        {t('dlh.queue.see')}
      </button>
    </div>
  );
}

export function QueueSummaryCard({ onSeeQueue, onOpenSettings }: Actions) {
  const jobs = useDownloads((s) => s.jobs);
  const summary = summarizeQueue(jobs);
  const { active, failed, current } = summary;
  return (
    <>
      {active.length > 0 && <NetworkBanner />}
      {active.length > 0 && <BatteryHint />}
      <EngineNotice onOpenSettings={onOpenSettings} />
      <YoutubeBrokenNotice />
      {current && <ActiveCard job={current} count={active.length} onSee={onSeeQueue} />}
      {failed.length > 0 && <FailedLine count={failed.length} onSee={onSeeQueue} />}
      <OtherFinished summary={summary} total={jobs.length} onSee={onSeeQueue} />
    </>
  );
}
