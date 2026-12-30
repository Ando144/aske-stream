import { useState } from 'react';
import { CircleHelp, CloudRain, LayoutGrid, Music } from 'lucide-react';
import { useT, type MessageKey } from '../../i18n';
import { useLibrary } from '../../stores/library';
import { usePlayer } from '../../stores/player';
import { musicLoaded, useStudy } from '../../stores/study';
import { availableAmbient } from '../../study/ambient';
import { appsSummary } from '../../study/appList';
import { clampStudyMinutes, STUDY_PRESETS_MIN, type StudySource } from '../../study/session';
import { HelpSheet } from '../HelpSheet';
import { Artwork } from '../player/Artwork';
import { usePlayingInfo } from '../player/usePlayingInfo';
import { PlaylistArt } from '../PlaylistArt';
import { ScreenTip } from '../ScreenTip';
import { AllowedAppsSheet } from './AllowedAppsSheet';
import { AmbientMixer } from './AmbientMixer';
import { GuardPermissionSheet } from './GuardPermissionSheet';
import { MinutesSheet } from './MinutesSheet';
import { SetupRow, SetupSheet } from './SetupRow';
import { SourcePicker } from './SourcePicker';
import { StudyStats } from './StudyStats';
import { TimeDial } from './TimeDial';
import { allGranted, readPermissions } from './useGuardPermissions';
import '../../studySetup.css';

type SheetName = 'help' | 'minutes' | 'music' | 'ambient' | 'apps' | 'permissions';
type OpenSheet = (sheet: SheetName | null) => void;

function Header({ onHelp }: { onHelp: () => void }) {
  const t = useT();
  return (
    <header className="page-header study-setup-header">
      <h1>{t('study.title')}</h1>
      <button type="button" className="icon-btn" aria-label={t('study.help')} onClick={onHelp}>
        <CircleHelp size={22} aria-hidden />
      </button>
    </header>
  );
}

function Presets({ minutes, onPick }: { minutes: number; onPick: (m: number) => void }) {
  const t = useT();
  return (
    <div className="study-presets">
      {STUDY_PRESETS_MIN.map((m) => (
        <button
          key={m}
          type="button"
          className={`chip${minutes === m ? ' active' : ''}`}
          aria-pressed={minutes === m}
          aria-label={t('study.minutes', { minutes: m, count: m })}
          onClick={() => onPick(m)}
        >
          {m}
        </button>
      ))}
    </div>
  );
}

function PlayingArt() {
  return <Artwork info={usePlayingInfo()} size={32} />;
}

function MusicRow({ source, onClick }: { source: StudySource; onClick: () => void }) {
  const t = useT();
  const playlists = useLibrary((s) => s.playlists);
  const tracks = useLibrary((s) => s.tracks);
  const playlist =
    source.kind === 'playlist' ? playlists.find((pl) => pl.id === source.id) : undefined;
  const kind = source.kind === 'playlist' ? 'library' : source.kind;
  let icon = <Music size={22} />;
  if (source.kind === 'keep') icon = <PlayingArt />;
  else if (playlist) icon = <PlaylistArt playlist={playlist} tracks={tracks} size={32} />;
  return (
    <SetupRow
      icon={icon}
      title={t('study.source')}
      value={playlist?.name ?? t(`study.source.${kind}`)}
      onClick={onClick}
    />
  );
}

function Rows({ source, onOpen }: { source: StudySource; onOpen: OpenSheet }) {
  const t = useT();
  const ambient = useStudy((s) => s.ambient);
  const allowed = useStudy((s) => s.allowedApps);
  const sounds = availableAmbient()
    .filter((id) => (ambient[id] ?? 0) > 0)
    .map((id) => t(`study.ambient.${id}` as MessageKey));
  return (
    <div className="study-rows">
      <MusicRow source={source} onClick={() => onOpen('music')} />
      <SetupRow
        icon={<CloudRain size={22} />}
        title={t('study.ambient')}
        value={sounds.join(', ') || t('study.ambient.none')}
        onClick={() => onOpen('ambient')}
      />
      <SetupRow
        icon={<LayoutGrid size={22} />}
        title={t('study.apps')}
        value={appsSummary(allowed) || t('study.apps.none')}
        onClick={() => onOpen('apps')}
      />
    </div>
  );
}

interface SheetsProps {
  sheet: SheetName | null;
  onOpen: OpenSheet;
  minutes: number;
  onMinutes: (minutes: number) => void;
  source: StudySource;
  onSource: (source: StudySource) => void;
  /** A song or station is loaded, so "keep" can be offered. */
  loaded: boolean;
  onStart: (lock?: 'pin') => void;
}

/** Closing the apps with some chosen and a permission missing leads to the permissions. */
async function closeApps(onOpen: OpenSheet) {
  onOpen(null);
  if (useStudy.getState().allowedApps.length === 0) return;
  if (!allGranted(await readPermissions())) onOpen('permissions');
}

function ChoiceSheet({ sheet, onOpen, source, onSource, loaded }: SheetsProps) {
  const t = useT();
  const close = () => onOpen(null);
  const music = sheet === 'music';
  return (
    <SetupSheet
      title={t(music ? 'study.source' : 'study.ambient')}
      className={music ? '' : 'study-sheet-mixer'}
      onClose={close}
    >
      {music ? (
        <SourcePicker value={source} onChange={onSource} keepAvailable={loaded} />
      ) : (
        <AmbientMixer />
      )}
      <button type="button" className="btn primary" onClick={close}>
        {t('playlists.reorderDone')}
      </button>
    </SetupSheet>
  );
}

function Sheets(props: SheetsProps) {
  const { sheet, onOpen, minutes, onMinutes, onStart } = props;
  const close = () => onOpen(null);
  if (sheet === 'help') return <HelpSheet id="study-mode" onClose={close} />;
  if (sheet === 'minutes') {
    return <MinutesSheet minutes={minutes} onChange={onMinutes} onClose={close} />;
  }
  if (sheet === 'music' || sheet === 'ambient') return <ChoiceSheet {...props} />;
  if (sheet === 'apps') return <AllowedAppsSheet onClose={() => void closeApps(onOpen)} />;
  if (sheet === 'permissions') return <GuardPermissionSheet onClose={close} onStart={onStart} />;
  return null;
}

/** Without a choice in this visit: carry on with what is loaded, or else the last source. */
function useStudySource() {
  const last = useStudy((s) => s.lastChoice.source);
  const loaded = usePlayer(musicLoaded);
  const [picked, setSource] = useState<StudySource | null>(null);
  const usable = picked && (loaded || picked.kind !== 'keep') ? picked : null;
  const source: StudySource = usable ?? (loaded ? { kind: 'keep' } : last);
  return { source, setSource, loaded };
}

export function StudySetup() {
  const t = useT();
  const lastChoice = useStudy((s) => s.lastChoice);
  const hasApps = useStudy((s) => s.allowedApps.length > 0);
  const [minutes, setMinutes] = useState(lastChoice.minutes);
  const { source, setSource, loaded } = useStudySource();
  const [sheet, setSheet] = useState<SheetName | null>(null);

  const start = (lock?: 'pin') =>
    void useStudy.getState().start(clampStudyMinutes(minutes), source, lock);
  async function onStartPressed() {
    if (hasApps && !allGranted(await readPermissions())) setSheet('permissions');
    else start();
  }

  return (
    <div className="page study-setup">
      <Header onHelp={() => setSheet('help')} />
      <ScreenTip id="study-pin" text="study.tip" helpId="study-mode" />
      <TimeDial minutes={minutes} onChange={setMinutes} onEdit={() => setSheet('minutes')} />
      <Presets minutes={minutes} onPick={setMinutes} />
      <Rows source={source} onOpen={setSheet} />
      <button
        type="button"
        className="btn primary study-big study-start"
        onClick={() => void onStartPressed()}
      >
        {t('study.start')}
      </button>
      <p className="small muted study-explain">
        {t(hasApps ? 'study.guard.explain' : 'study.pinExplain')}
      </p>
      <StudyStats />
      <Sheets
        sheet={sheet}
        onOpen={setSheet}
        minutes={minutes}
        onMinutes={setMinutes}
        source={source}
        onSource={setSource}
        loaded={loaded}
        onStart={start}
      />
    </div>
  );
}
