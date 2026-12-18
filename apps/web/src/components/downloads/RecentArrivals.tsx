import { Check } from 'lucide-react';
import { summarizeQueue } from '../../downloads/queueSummary';
import { useT } from '../../i18n';
import { useDownloads } from '../../stores/downloads';
import { SongThumb } from '../SongThumb';

export function RecentArrivals({ onSeeAll }: { onSeeAll: () => void }) {
  const t = useT();
  const jobs = useDownloads((s) => s.jobs);
  const { recent } = summarizeQueue(jobs);
  if (recent.length === 0) return null;
  return (
    <section className="dlh-recent">
      <div className="dlh-sec">
        <h2>{t('dlh.recent.title')}</h2>
        <button type="button" className="dlh-action" onClick={onSeeAll}>
          {t('dlh.recent.seeAll')}
        </button>
      </div>
      {recent.map((job) => (
        <div key={job.id} className="dlh-card">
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
            <div className="muted small">
              {job.target === 'device-only' ? t('dl.st.savedLocal') : t('dl.inLibrary')}
            </div>
          </div>
          <span className="dlh-check" aria-hidden>
            <Check size={18} />
          </span>
        </div>
      ))}
    </section>
  );
}
