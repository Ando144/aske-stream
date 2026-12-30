import { useRef, type KeyboardEvent } from 'react';
import { Check } from 'lucide-react';
import { useT } from '../../i18n';
import { nextRadioIndex } from '../../lib/radioKeys';
import { useLibrary } from '../../stores/library';
import { usePlayer } from '../../stores/player';
import { songLoaded } from '../../stores/study';
import type { StudySource } from '../../study/session';
import { PlaylistArt } from '../PlaylistArt';

interface Props {
  value: StudySource;
  onChange: (source: StudySource) => void;
}

interface PickerProps extends Props {
  /** Offers to carry on with what is playing. */
  keepAvailable: boolean;
  /** Whether to say that another source starts after the loaded song. */
  showAfterHint?: boolean;
}

/** Radio list instead of a <select>, which cannot show pictures. */
function PlaylistOptions({
  selectedId,
  onPick,
}: {
  selectedId: string;
  onPick: (id: string) => void;
}) {
  const t = useT();
  const playlists = useLibrary((s) => s.playlists);
  const tracks = useLibrary((s) => s.tracks);
  const radios = useRef<(HTMLButtonElement | null)[]>([]);
  if (playlists.length === 0) return null;
  const label = t('study.source.playlist');
  // The group is a single Tab stop: the chosen playlist, or the first one when none is.
  const tabStop = Math.max(
    0,
    playlists.findIndex((pl) => pl.id === selectedId),
  );
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const next = nextRadioIndex(event.key, index, playlists.length);
    if (next === null) return;
    event.preventDefault();
    radios.current[next]?.focus();
    onPick(playlists[next]!.id);
  };
  return (
    <>
      <span className="small muted" aria-hidden>
        {label}
      </span>
      <div className="study-playlists" role="radiogroup" aria-label={label}>
        {playlists.map((pl, index) => {
          const checked = pl.id === selectedId;
          return (
            <button
              key={pl.id}
              ref={(button) => {
                radios.current[index] = button;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={index === tabStop ? 0 : -1}
              className="menu-item study-playlist"
              onClick={() => onPick(pl.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              <PlaylistArt playlist={pl} tracks={tracks} size={32} />
              <span className="grow ellipsis">{pl.name}</span>
              {checked && <Check size={20} aria-hidden />}
            </button>
          );
        })}
      </div>
    </>
  );
}

function SourceChips({ value, onChange, keepAvailable }: PickerProps) {
  const t = useT();
  const kinds = [...(keepAvailable ? (['keep'] as const) : []), 'library', 'calm'] as const;
  return (
    <div className="chips study-source-chips">
      {kinds.map((kind) => (
        <button
          key={kind}
          type="button"
          className={`chip${value.kind === kind ? ' active' : ''}`}
          aria-pressed={value.kind === kind}
          onClick={() => onChange({ kind })}
        >
          {t(`study.source.${kind}`)}
        </button>
      ))}
    </div>
  );
}

/** Keep, library, calm mix or one playlist: shared by the setup screen and the "Change" sheet. */
export function SourcePicker(props: PickerProps) {
  const { value, onChange, showAfterHint = true } = props;
  const t = useT();
  const hasSong = usePlayer(songLoaded);
  return (
    <div className="study-section">
      <SourceChips {...props} />
      {value.kind === 'keep' && <p className="small muted">{t('study.source.keepHint')}</p>}
      {value.kind === 'calm' && <p className="small muted">{t('study.source.calmHint')}</p>}
      {showAfterHint && hasSong && value.kind !== 'keep' && (
        <p className="small muted">{t('study.source.afterHint')}</p>
      )}
      <PlaylistOptions
        selectedId={value.kind === 'playlist' ? value.id : ''}
        onPick={(id) => onChange({ kind: 'playlist', id })}
      />
    </div>
  );
}
