import { useMemo, useRef, useState } from 'react';
import type { Playlist } from '@aske/shared';
import { deliverTextFile, type DeliveredFile } from '../../export/deliver';
import {
  EXPORT_MIME,
  exportFileName,
  planExport,
  toExportCsv,
  type ExportPlan,
} from '../../export/playlistExport';
import { useT } from '../../i18n';
import { useLibrary } from '../../stores/library';
import { toast } from '../../stores/ui';
import { AppLogos, SpotifyLogo, YtMusicLogo } from '../art/AppLogos';
import { HelpButton } from '../HelpSheet';
import { Sheet } from '../Sheet';
import { ExportSteps, type ExportDestination } from './ExportSteps';
import { ExportSummary } from './ExportSummary';
import { YoutubeWatchOption } from './YoutubeWatchOption';
import '../../importHelp.css';
import '../../exportSheet.css';

type Done = DeliveredFile & { destination: ExportDestination };

function useExport(name: string, plan: ExportPlan) {
  const t = useT();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const start = async (destination: ExportDestination) => {
    // State updates are async; the ref is what stops a fast second tap.
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const file = await deliverTextFile({
        fileName: exportFileName(name),
        mimeType: EXPORT_MIME,
        text: toExportCsv(plan.included),
      });
      setDone({ ...file, destination });
    } catch (err) {
      console.error('Could not export the playlist', err);
      const tooBig = err instanceof Error && err.message === 'too_big';
      toast(t(tooBig ? 'exp.err.tooBig' : 'exp.err.save'), 'error');
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return { busy, done, start };
}

function ChooseView({
  plan,
  busy,
  onChoose,
}: {
  plan: ExportPlan;
  busy: boolean;
  onChoose(destination: ExportDestination): void;
}) {
  const t = useT();
  const disabled = busy || plan.included.length === 0;
  return (
    <>
      <div className="imp-logos">
        <AppLogos size={52} />
      </div>
      <h2 className="imp-title">{t('exp.title')}</h2>
      <ExportSummary plan={plan} />
      <button
        type="button"
        className="imp-option exp-destination"
        disabled={disabled}
        onClick={() => onChoose('Spotify')}
      >
        <SpotifyLogo size={36} />
        <strong>{t('exp.toSpotify')}</strong>
      </button>
      <button
        type="button"
        className="imp-option exp-destination"
        disabled={disabled}
        onClick={() => onChoose('YouTube Music')}
      >
        <YtMusicLogo size={36} />
        <strong>{t('exp.toYtMusic')}</strong>
      </button>
      <div className="imp-more-help">
        <HelpButton id="playlist-export" />
      </div>
      <YoutubeWatchOption trackIds={plan.included.map((r) => r.trackId)} />
    </>
  );
}

/** Takes a playlist out to Spotify or YouTube Music: saves a CSV and explains how to upload it. */
export function ExportSheet({ playlist, onClose }: { playlist: Playlist; onClose(): void }) {
  const t = useT();
  const tracks = useLibrary((s) => s.tracks);
  const plan = useMemo(() => planExport(playlist, tracks), [playlist, tracks]);
  const { busy, done, start } = useExport(playlist.name, plan);
  return (
    <Sheet onClose={onClose} className="sheet imp-sheet exp-sheet" label={t('exp.menu')}>
      {done ? (
        <ExportSteps {...done} />
      ) : (
        <ChooseView plan={plan} busy={busy} onChoose={(to) => void start(to)} />
      )}
    </Sheet>
  );
}
