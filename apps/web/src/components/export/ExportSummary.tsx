import { useT } from '../../i18n';
import type { ExportPlan } from '../../export/playlistExport';
import { useLibrary } from '../../stores/library';
import { Cover } from '../Cover';

const EXCLUDED_SHOWN = 20;

function ExcludedRow({ trackId, reason }: ExportPlan['excluded'][number]) {
  const t = useT();
  const track = useLibrary((s) => s.tracks[trackId]);
  return (
    <li className="exp-excluded-row">
      <Cover trackId={trackId} hasCover={track?.hasCover ?? false} size={40} />
      <div className="exp-excluded-text">
        <div className="track-title">{track?.title.trim() || t('exp.untitled')}</div>
        <div className="faint small">{t(`exp.reason.${reason}`)}</div>
      </div>
    </li>
  );
}

function ExcludedList({ excluded }: { excluded: ExportPlan['excluded'] }) {
  const t = useT();
  const hidden = excluded.length - EXCLUDED_SHOWN;
  return (
    <section className="exp-excluded">
      <h3>{t('exp.summary.excluded')}</h3>
      <ul>
        {/* A playlist may hold the same track twice, so the id alone is not a unique key. */}
        {excluded.slice(0, EXCLUDED_SHOWN).map((item, index) => (
          <ExcludedRow key={`${index}-${item.trackId}`} {...item} />
        ))}
      </ul>
      {hidden > 0 && <p className="imp-note">{t('exp.summary.more', { count: hidden })}</p>}
    </section>
  );
}

export function ExportSummary({ plan }: { plan: ExportPlan }) {
  const t = useT();
  const count = plan.included.length;
  return (
    <div className="exp-summary">
      <p className="exp-count">
        {count === 0
          ? t('exp.summary.none')
          : t('exp.summary.count', { count, total: plan.total - plan.missing })}
      </p>
      {plan.excluded.length > 0 && <ExcludedList excluded={plan.excluded} />}
      {plan.missing > 0 && (
        <p className="imp-note">{t('exp.summary.missing', { count: plan.missing })}</p>
      )}
      {plan.large && <p className="exp-warning">{t('exp.summary.large')}</p>}
    </div>
  );
}
