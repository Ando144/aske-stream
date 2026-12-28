import { useEffect, useState } from 'react';
import { BarChart3, ChevronRight } from 'lucide-react';
import { useT } from '../../i18n';
import { recapVisible, useStats } from '../../stores/stats';
import { summarizeStudy, type StudySummary } from '../../study/records';
import { getStudyRepo } from '../../study/repo';
import { ConsentSheet } from '../stats/ConsentSheet';
import { SetupSheet } from './SetupRow';

const HISTORY_DAYS = 90;
const DAY_MS = 86_400_000;

function useStudySummary(enabled: boolean): StudySummary | null {
  const [summary, setSummary] = useState<StudySummary | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let stale = false;
    const now = Date.now();
    getStudyRepo()
      .listBetween(now - HISTORY_DAYS * DAY_MS, now)
      .then((records) => !stale && setSummary(summarizeStudy(records, now)))
      .catch((e) => console.error('could not load the study time', e));
    return () => {
      stale = true;
    };
  }, [enabled]);
  return summary;
}

function Figures({ summary }: { summary: StudySummary }) {
  const t = useT();
  const items = [
    ['study.stats.today', `${summary.todayMin} min`],
    ['study.stats.week', `${summary.weekMin} min`],
    ['study.stats.sessions', summary.sessions],
    ['study.stats.streak', summary.streakDays],
  ] as const;
  return (
    <div className="study-stats">
      {items.map(([key, value]) => (
        <div key={key} className="panel study-stat">
          <strong>{value}</strong>
          <span className="small muted">{t(key)}</span>
        </div>
      ))}
    </div>
  );
}

/** One line under the start button; the figures, or how to keep them, open in a sheet. */
export function StudyStats() {
  const t = useT();
  const consent = useStats((s) => s.consent);
  const [open, setOpen] = useState<'stats' | 'consent' | null>(null);
  const visible = recapVisible(consent);
  const summary = useStudySummary(visible);
  if (visible && !summary) return null;
  const line = summary
    ? t('study.stats.line', { today: summary.todayMin, week: summary.weekMin })
    : t('study.openStats');

  return (
    <>
      <button
        type="button"
        className="study-stats-line muted"
        aria-haspopup="dialog"
        onClick={() => setOpen('stats')}
      >
        <BarChart3 size={18} aria-hidden />
        <span>{line}</span>
        <ChevronRight size={18} aria-hidden />
      </button>
      {open === 'stats' && (
        <SetupSheet title={t('study.stats.title')} onClose={() => setOpen(null)}>
          {visible && summary ? (
            <Figures summary={summary} />
          ) : (
            <>
              <p className="muted">{t('study.stats.off')}</p>
              <button type="button" className="btn" onClick={() => setOpen('consent')}>
                {t('study.stats.enable')}
              </button>
            </>
          )}
        </SetupSheet>
      )}
      {open === 'consent' && <ConsentSheet onClose={() => setOpen(null)} />}
    </>
  );
}
