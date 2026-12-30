import { Check } from 'lucide-react';
import { useT } from '../../i18n';
import { usePlayer } from '../../stores/player';
import { musicLoaded, useStudy } from '../../stores/study';
import { StudySong } from './StudySong';
import { TimeRing } from './TimeRing';

export function StudyDone() {
  const t = useT();
  const minutes = useStudy((s) => s.lastResult?.minutes ?? 0);
  const lastChoice = useStudy((s) => s.lastChoice);
  const again = () => {
    useStudy.getState().dismissDone();
    const source = musicLoaded(usePlayer.getState())
      ? ({ kind: 'keep' } as const)
      : lastChoice.source;
    void useStudy.getState().start(lastChoice.minutes, source);
  };
  return (
    <div className="page study-done">
      <div className="study-done-ring">
        <TimeRing size="focus" fraction={1}>
          <Check className="study-done-mark" aria-hidden />
        </TimeRing>
      </div>
      <h1>{t('study.done.title')}</h1>
      <p>{t('study.done.body', { minutes, count: minutes })}</p>
      <StudySong />
      <button className="btn primary study-big" onClick={again}>
        {t('study.done.again')}
      </button>
      <button className="btn study-big" onClick={() => useStudy.getState().dismissDone()}>
        {t('study.done.close')}
      </button>
    </div>
  );
}
