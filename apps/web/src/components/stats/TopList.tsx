import { useState, type ReactNode } from 'react';
import { useT } from '../../i18n';

export interface TopRow {
  key: string;
  name: string;
  sub?: string;
  art: ReactNode;
  plays: number;
  minutes: number;
}

const SHOWN = 5;

/** A ranking that shows its first five rows until asked for the rest. */
export function TopList({ title, rows }: { title: string; rows: TopRow[] }) {
  const t = useT();
  const [all, setAll] = useState(false);
  if (rows.length === 0) return null;
  return (
    <section className="panel stat-top">
      <h3 className="section-title">{title}</h3>
      <ol>
        {(all ? rows : rows.slice(0, SHOWN)).map((row) => (
          <li key={row.key}>
            {row.art}
            <div className="grow ellipsis">
              <div className="ellipsis">{row.name}</div>
              {row.sub && <div className="faint small ellipsis">{row.sub}</div>}
            </div>
            <div className="faint small top-figures">
              <div>{t('stats.playsCount', { count: row.plays })}</div>
              <div>{t('stats.minutesCount', { count: row.minutes })}</div>
            </div>
          </li>
        ))}
      </ol>
      {rows.length > SHOWN && (
        <button className="btn small" aria-expanded={all} onClick={() => setAll(!all)}>
          {t(all ? 'insights.showLess' : 'insights.showMore')}
        </button>
      )}
    </section>
  );
}
