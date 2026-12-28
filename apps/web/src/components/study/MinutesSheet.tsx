import { useState, type FormEvent } from 'react';
import { useT } from '../../i18n';
import { clampStudyMinutes, STUDY_MAX_MIN, STUDY_MIN_MIN } from '../../study/session';
import { SetupSheet } from './SetupRow';

interface Props {
  minutes: number;
  onChange: (minutes: number) => void;
  onClose: () => void;
}

/** The exact minutes, typed. */
export function MinutesSheet({ minutes, onChange, onClose }: Props) {
  const t = useT();
  const [text, setText] = useState(String(minutes));

  function submit(e: FormEvent) {
    e.preventDefault();
    if (text.trim() !== '') onChange(clampStudyMinutes(Number(text)));
    onClose();
  }

  return (
    <SetupSheet title={t('study.dial.edit')} onClose={onClose}>
      <form className="study-sheet-form" onSubmit={submit}>
        <input
          className="input"
          type="number"
          inputMode="numeric"
          min={STUDY_MIN_MIN}
          max={STUDY_MAX_MIN}
          value={text}
          placeholder={`${STUDY_MIN_MIN}-${STUDY_MAX_MIN}`}
          aria-label={t('study.dial')}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn primary" formNoValidate>
          {t('playlists.reorderDone')}
        </button>
      </form>
    </SetupSheet>
  );
}
