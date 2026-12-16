import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { SpotifyGuide, type GuideTopic } from '../components/spotify/guide/SpotifyGuide';
import { SendToPhoneStep } from '../components/spotify/send/SendToPhoneStep';
import { CheckStep } from '../components/spotify/steps/CheckStep';
import { FileStep } from '../components/spotify/steps/FileStep';
import { Wizard } from '../components/spotify/Wizard';
import { useT, type Translate } from '../i18n';
import { isNative } from '../native/platform';
import type { ReadPlaylist } from '../spotify/source';
import { useSpotifyImport } from '../stores/spotifyImport';
import { toast } from '../stores/ui';

const TOTAL_STEPS = isNative ? 2 : 3;
const STEP_NUMBER = { file: 1, check: 2, send: 3 };
const GUIDE_TOPICS = ['makePublic', 'exportify', 'liked', 'viaYtMusic'] as const;

interface Entry {
  step: keyof typeof STEP_NUMBER;
  items: ReadPlaylist[];
}

const START: Entry = { step: 'file', items: [] };

function useRefreshParam(refresh: string | null, onRefresh: () => void): void {
  const [, navigate] = useLocation();
  useEffect(() => {
    if (!refresh) return;
    useSpotifyImport.getState().setRefreshTarget(refresh);
    onRefresh();
    navigate('/spotify', { replace: true });
  }, [refresh, onRefresh, navigate]);

  // An abandoned "bring the new ones" must not capture the next, unrelated import.
  useEffect(() => () => useSpotifyImport.getState().setRefreshTarget(null), []);
}

async function startImport(t: Translate, items: ReadPlaylist[]): Promise<boolean> {
  const store = useSpotifyImport.getState();
  const before = new Set(store.jobs.map((j) => j.id));
  const refreshOf = store.refreshTarget;
  try {
    await store.add(items, refreshOf ? { refreshOf } : undefined);
  } catch (err) {
    console.error('Could not start the Spotify import', err);
    toast(t('spView.addFailed'), 'error');
    return false;
  }
  const created = useSpotifyImport.getState().jobs.some((j) => !before.has(j.id));
  const first = items[0];
  if (refreshOf && !created) toast(t('spView.nothingNew'));
  else if (created && first) toast(t('imp.pick.started', { name: first.playlist.name }));
  return true;
}

function Check({ entry, onChange }: { entry: Entry; onChange(entry: Entry): void }) {
  const t = useT();
  const [, navigate] = useLocation();
  const starting = useRef(false);
  const confirm = async () => {
    if (!isNative) return onChange({ ...entry, step: 'send' });
    if (starting.current) return;
    starting.current = true;
    const started = await startImport(t, entry.items);
    starting.current = false;
    if (started) navigate('/download');
  };
  return (
    <CheckStep
      items={entry.items}
      onRemove={(i) => onChange({ ...entry, items: entry.items.filter((_, n) => n !== i) })}
      onConfirm={() => void confirm()}
      onBack={() => onChange({ ...entry, step: 'file' })}
      confirmLabel={t(isNative ? 'spView.confirm.phone' : 'spView.confirm.web')}
    />
  );
}

function FileFlow({ entry, onChange }: { entry: Entry; onChange(entry: Entry): void }) {
  const [, navigate] = useLocation();
  const [guide, setGuide] = useState<GuideTopic | null>(null);
  const leave = () => {
    useSpotifyImport.getState().setRefreshTarget(null);
    navigate('/download');
  };
  return (
    <Wizard step={STEP_NUMBER[entry.step]} total={TOTAL_STEPS}>
      {guide && (
        <SpotifyGuide topic={guide} onDone={() => setGuide(null)} onBack={() => setGuide(null)} />
      )}
      <div hidden={guide !== null}>
        {entry.step === 'file' && (
          <FileStep
            onRead={(items) => onChange({ step: 'check', items })}
            onGuide={setGuide}
            onBack={leave}
          />
        )}
        {entry.step === 'check' && <Check entry={entry} onChange={onChange} />}
        {entry.step === 'send' && (
          <SendToPhoneStep
            items={entry.items}
            onBack={() => onChange({ ...entry, step: 'check' })}
          />
        )}
      </div>
    </Wizard>
  );
}

function GuideOnly({ topic }: { topic: GuideTopic }) {
  const [, navigate] = useLocation();
  const leave = () => navigate('/download');
  return (
    <Wizard>
      <SpotifyGuide topic={topic} onDone={leave} onBack={leave} />
    </Wizard>
  );
}

/** Brings playlists from an Exportify file; `?guide=` shows one illustrated guide instead. */
export function SpotifyImportView() {
  const [entry, setEntry] = useState<Entry>(START);
  const onRefresh = useCallback(() => setEntry(START), []);
  const params = new URLSearchParams(useSearch());
  useRefreshParam(params.get('refresh'), onRefresh);
  const topic = GUIDE_TOPICS.find((id) => id === params.get('guide'));
  return topic ? <GuideOnly topic={topic} /> : <FileFlow entry={entry} onChange={setEntry} />;
}
