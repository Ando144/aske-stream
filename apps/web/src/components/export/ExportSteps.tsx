import type { DeliveredFile } from '../../export/deliver';
import { useT } from '../../i18n';
import { TUNEMYMUSIC_URL } from '../spotify/guide/SpotifyGuide';

export type ExportDestination = 'Spotify' | 'YouTube Music';

export function ExportSteps({
  destination,
  where,
  fileName,
}: DeliveredFile & { destination: ExportDestination }) {
  const t = useT();
  const steps = [
    t('exp.step1', { file: fileName }),
    t('exp.step2', { app: destination }),
    t('exp.step3'),
  ];
  return (
    <>
      <h2 className="imp-title">{t('exp.done.title')}</h2>
      <p className="exp-where">{t(`exp.where.${where}`, { file: fileName })}</p>
      <ol className="imp-steps">
        {steps.map((text, index) => (
          <li key={index} className="imp-step">
            <span className="imp-step-number" aria-hidden>
              {index + 1}
            </span>
            <span>{text}</span>
          </li>
        ))}
      </ol>
      <a className="btn primary exp-open" href={TUNEMYMUSIC_URL} target="_blank" rel="noreferrer">
        {t('exp.open')}
      </a>
      <p className="imp-note exp-center">{t('exp.notOurs')}</p>
    </>
  );
}
