import { useRef, type HTMLAttributes, type KeyboardEvent, type PointerEvent } from 'react';
import { useT } from '../../i18n';
import { dialDrag, dialKey, dialParts, dialSnap } from '../../study/dial';
import { STUDY_MAX_MIN, STUDY_MIN_MIN } from '../../study/session';
import { TimeRing } from './TimeRing';

interface TimeDialProps {
  minutes: number;
  onChange: (minutes: number) => void;
  /** The number was tapped. */
  onEdit: () => void;
}

/** Behaviour of the knob: dragging, keyboard and what a screen reader hears. */
function useDialKnob(
  minutes: number,
  onChange: (minutes: number) => void,
): HTMLAttributes<HTMLDivElement> {
  const t = useT();
  /** Unlimited position of the current drag, or null when not dragging. */
  const drag = useRef<number | null>(null);
  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    drag.current = minutes;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const ring = e.currentTarget.parentElement;
    if (drag.current === null || !ring) return;
    const rect = ring.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    drag.current = dialDrag(dx, dy, drag.current);
    const next = dialSnap(drag.current);
    if (next !== minutes) onChange(next);
  }

  function endDrag() {
    drag.current = null;
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const next = dialKey(e.key, minutes);
    if (next === null) return;
    e.preventDefault();
    onChange(next);
  }

  return {
    role: 'slider',
    tabIndex: 0,
    'aria-label': t('study.dial'),
    'aria-valuemin': STUDY_MIN_MIN,
    'aria-valuemax': STUDY_MAX_MIN,
    'aria-valuenow': minutes,
    'aria-valuetext': `${minutes} ${t('study.minutesWord')}`,
    onPointerDown,
    onPointerMove,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    onKeyDown,
  };
}

/** Ring to choose the study time: only the knob (or the keyboard) moves it. */
export function TimeDial({ minutes, onChange, onEdit }: TimeDialProps) {
  const t = useT();
  const knob = useDialKnob(minutes, onChange);
  const { laps, fraction } = dialParts(minutes);

  return (
    <TimeRing size="setup" laps={laps} fraction={fraction} knob={knob}>
      <button
        type="button"
        className="time-ring-value time-ring-edit"
        aria-label={t('study.dial.edit')}
        onClick={onEdit}
      >
        {minutes}
      </button>
      <span className="time-ring-label">{t('study.minutesWord')}</span>
    </TimeRing>
  );
}
