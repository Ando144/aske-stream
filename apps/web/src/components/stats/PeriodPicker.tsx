import { ChevronLeft, ChevronRight } from 'lucide-react';
import { posterCopy } from '../../draw/monthPoster';
import { t as translateNow, useI18n, useT, type Language } from '../../i18n';
import { currentPeriod, shiftPeriod, type RecapPeriod } from '../../stats/recap';

interface Props {
  period: RecapPeriod;
  onChange: (period: RecapPeriod) => void;
}

/**
 * The month and year in words, or just the year. Taken from the poster, which already covers the
 * browsers that have no Basque dates.
 */
export function periodLabel(language: Language, period: RecapPeriod): string {
  if (period.kind === 'year') return String(period.year);
  const empty = { headliner: null, others: [], song: null, minutes: 0, tracks: 0, activeDays: 0 };
  return posterCopy({ ...empty, year: period.year, month: period.month }, translateNow, language)
    .month;
}

function isCurrent(period: RecapPeriod): boolean {
  const now = currentPeriod(period.kind, Date.now());
  return JSON.stringify(now) === JSON.stringify(period);
}

export function PeriodPicker({ period, onChange }: Props) {
  const t = useT();
  const language = useI18n((s) => s.language);
  const kinds = ['month', 'year'] as const;
  return (
    <div className="period-picker">
      <div className="segmented" role="radiogroup" aria-label={t('stats.title')}>
        {kinds.map((kind) => (
          <button
            key={kind}
            role="radio"
            aria-checked={period.kind === kind}
            className={period.kind === kind ? 'active' : ''}
            onClick={() => onChange(currentPeriod(kind, Date.now()))}
          >
            {t(kind === 'month' ? 'stats.period.month' : 'stats.period.year')}
          </button>
        ))}
      </div>
      <div className="row period-nav">
        <button
          className="icon-btn"
          aria-label={t('stats.period.prev')}
          onClick={() => onChange(shiftPeriod(period, -1))}
        >
          <ChevronLeft size={20} />
        </button>
        <strong className="period-name">{periodLabel(language, period)}</strong>
        <button
          className="icon-btn"
          aria-label={t('stats.period.next')}
          disabled={isCurrent(period)}
          onClick={() => onChange(shiftPeriod(period, 1))}
        >
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  );
}
