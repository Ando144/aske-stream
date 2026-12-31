import { useT } from '../../i18n';
import type { RecapSummary } from '../../stats/recap';

function Card({ label, value, quiet }: { label: string; value: string | number; quiet?: boolean }) {
  return (
    <div className={`stat-card${quiet ? ' quiet' : ''}`}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

export function RecapCards({ summary }: { summary: RecapSummary }) {
  const t = useT();
  return (
    <div className="stat-grid">
      <Card label={t('stats.card.minutes')} value={summary.minutes} />
      <Card label={t('stats.card.plays')} value={summary.plays} />
      <Card label={t('stats.card.tracks')} value={summary.distinctTracks} />
      <Card label={t('stats.card.artists')} value={summary.distinctArtists} />
      <Card label={t('stats.card.activeDays')} value={summary.activeDays} />
      <Card
        label={t('stats.card.streak')}
        value={t('stats.days', { count: summary.longestStreakDays })}
      />
      <Card label={t('stats.card.skipped')} value={summary.skipped} quiet />
    </div>
  );
}
