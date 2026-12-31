import { useEffect, useState } from 'react';
import { useSearch } from 'wouter';
import { useT } from '../i18n';
import { HelpButton } from '../components/HelpSheet';
import { ConsentSheet } from '../components/stats/ConsentSheet';
import { InsightsSections } from '../components/stats/Insights';
import { PeriodPicker } from '../components/stats/PeriodPicker';
import { PosterSheet } from '../components/stats/PosterSheet';
import { RecapCards } from '../components/stats/RecapCards';
import { YearCard } from '../components/stories/YearCard';
import type { Insights } from '../stats/insights';
import { currentPeriod, periodRange, type RecapPeriod } from '../stats/recap';
import { useNotices } from '../stores/notices';
import { recapVisible, useStats } from '../stores/stats';
import '../insights.css';

type Loaded = { insights: Insights } | { failed: true } | null;

function PosterButton({ year, month }: { year: number; month: number }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn primary poster-button" onClick={() => setOpen(true)}>
        {t('insights.poster')}
      </button>
      {open && <PosterSheet year={year} month={month} onClose={() => setOpen(false)} />}
    </>
  );
}

function RecapBody({ period }: { period: RecapPeriod }) {
  const t = useT();
  const [loaded, setLoaded] = useState<Loaded>(null);

  useEffect(() => {
    let stale = false;
    setLoaded(null);
    useStats
      .getState()
      .loadInsights(period)
      .then((insights) => {
        if (stale) return;
        setLoaded({ insights });
        // The year counts as seen in its stories, not here.
        if (period.kind === 'month') useNotices.getState().recapShown(period);
      })
      .catch((err) => {
        console.error('Could not load the Recap', err);
        if (!stale) setLoaded({ failed: true });
      });
    return () => {
      stale = true;
    };
  }, [period]);

  if (!loaded) return null;
  if ('failed' in loaded) return <p className="error-text">{t('stats.err.load')}</p>;
  const { recap } = loaded.insights;
  if (recap.plays + recap.skipped === 0) return <p className="muted">{t('stats.empty')}</p>;
  return (
    <>
      {period.kind === 'month' && recap.plays > 0 && (
        <PosterButton year={period.year} month={period.month} />
      )}
      {period.kind === 'year' && recap.plays > 0 && <YearCard year={period.year} />}
      <RecapCards summary={recap} />
      {recap.plays > 0 && <InsightsSections insights={loaded.insights} period={period} />}
    </>
  );
}

/** The month or year asked for in the address (`?month=2026-12`, `?year=2026`), once begun. */
function askedPeriod(search: string): RecapPeriod | null {
  const params = new URLSearchParams(search);
  const month = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(params.get('month') ?? '');
  const year = /^\d{4}$/.exec(params.get('year') ?? '');
  const period: RecapPeriod | null = month
    ? { kind: 'month', year: Number(month[1]), month: Number(month[2]) }
    : year
      ? { kind: 'year', year: Number(year[0]) }
      : null;
  return period && periodRange(period).from <= Date.now() ? period : null;
}

function usePeriod() {
  const search = useSearch();
  const [period, setPeriod] = useState<RecapPeriod>(
    () => askedPeriod(search) ?? currentPeriod('month', Date.now()),
  );
  // A notice may ask for a month while this screen is already open.
  useEffect(() => {
    const asked = askedPeriod(search);
    if (asked) setPeriod(asked);
  }, [search]);
  return [period, setPeriod] as const;
}

export function RecapView() {
  const t = useT();
  const consent = useStats((s) => s.consent);
  const [period, setPeriod] = usePeriod();
  const [asking, setAsking] = useState(consent === 'unset');

  return (
    <div className="page recap-page">
      <header className="page-header">
        <h1>{t('stats.title')}</h1>
        <HelpButton id="listening-stats" label={t('stats.help')} />
      </header>
      {asking && <ConsentSheet onClose={() => setAsking(false)} />}
      {consent !== 'on' && (
        <div className="panel stats-off">
          <p className="muted">
            {t(consent === 'legacy' ? 'stats.settings.legacy' : 'stats.off.text')}
          </p>
          <button className="btn primary" onClick={() => setAsking(true)}>
            {t(consent === 'legacy' ? 'stats.settings.legacyButton' : 'stats.off.enable')}
          </button>
        </div>
      )}
      {recapVisible(consent) && (
        <>
          <PeriodPicker period={period} onChange={setPeriod} />
          <RecapBody period={period} />
        </>
      )}
    </div>
  );
}
