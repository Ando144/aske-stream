import { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { useI18n, useT } from '../../i18n';
import { useStudy } from '../../stores/study';
import { formatClock, remainingMs, type StudySession } from '../../study/session';
import { AllowedAppsRow } from './AllowedAppsRow';
import { HoldToExit } from './HoldToExit';
import { LockNotice } from './LockNotice';
import { SoundSheet } from './SoundSheet';
import { StudySong } from './StudySong';
import { TimeRing } from './TimeRing';

function useRemaining(session: StudySession): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return remainingMs(session, now);
}

/** The ring empties as the session goes by. */
function RingClock({ session }: { session: StudySession }) {
  const t = useT();
  const remaining = useRemaining(session);
  const clock = formatClock(remaining);
  return (
    <div className="study-ring">
      <TimeRing size="focus" fraction={remaining / (session.plannedMin * 60_000)}>
        <div
          className="time-ring-value study-clock"
          role="timer"
          aria-label={t('study.remaining', { time: clock })}
        >
          {clock}
        </div>
        <div className="time-ring-label">{t('study.of', { minutes: session.plannedMin })}</div>
      </TimeRing>
    </div>
  );
}

function FocusHeader({ session }: { session: StudySession }) {
  const t = useT();
  const language = useI18n((s) => s.language);
  const [soundOpen, setSoundOpen] = useState(false);
  const time = new Date(session.endsAt).toLocaleTimeString(language, {
    hour: '2-digit',
    minute: '2-digit',
  });
  return (
    <header className="study-top">
      <p className="study-ends">{t('study.endsAt', { time })}</p>
      <button type="button" className="study-sound-btn" onClick={() => setSoundOpen(true)}>
        <Volume2 size={22} aria-hidden />
        {t('study.sound')}
      </button>
      {soundOpen && <SoundSheet source={session.source} onClose={() => setSoundOpen(false)} />}
    </header>
  );
}

export function StudyFocus() {
  const session = useStudy((s) => s.session);
  if (!session) return null;
  return (
    <div className="page study-focus">
      <FocusHeader session={session} />
      <LockNotice mode={session.lock} />
      <RingClock session={session} />
      {session.lock === 'guard' && <AllowedAppsRow />}
      <StudySong />
      <HoldToExit />
    </div>
  );
}
