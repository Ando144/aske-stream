import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Download, LoaderCircle, Send, X } from 'lucide-react';
import { useLocation } from 'wouter';
import { RELEASES_URL } from '../../config';
import { hubAvailable } from '../../hub/client';
import { useT } from '../../i18n';
import { isNative } from '../../native/platform';
import { ensureLibrary } from '../../spotify/finish';
import {
  findImportedOrigin,
  loadOrigins,
  onlyNewTracks,
  saveOrigin,
  type PlaylistOrigin,
} from '../../spotify/origins';
import { flattenTracks, pickAction, pickTracks } from '../../spotify/pick';
import { errorAction, type ErrorAction } from '../../spotify/readErrors';
import { readSpotifyLink, type ReadError, type ReadPlaylist } from '../../spotify/source';
import { useImportHelp } from '../../stores/importHelp';
import { useLibrary } from '../../stores/library';
import { useParcel } from '../../stores/parcel';
import { useSpotifyImport } from '../../stores/spotifyImport';
import { toast } from '../../stores/ui';
import { GeneratedArt } from '../art/GeneratedArt';
import { SpotifyPickList } from './SpotifyPickList';

type ReadState =
  | { phase: 'reading' }
  | { phase: 'error'; error: ReadError }
  | { phase: 'ready'; items: ReadPlaylist[]; origin: PlaylistOrigin | null };

async function importedBefore(items: ReadPlaylist[]): Promise<PlaylistOrigin | null> {
  if (!isNative) return null;
  try {
    // A share can cold-start the app: without the library every playlist looks deleted.
    await ensureLibrary();
    const ids = new Set(useLibrary.getState().playlists.map((p) => p.id));
    return findImportedOrigin(await loadOrigins(), items[0]?.playlist.sourceUrl, ids);
  } catch (err) {
    console.warn('Could not check whether the Spotify playlist was imported before', err);
    return null;
  }
}

function useSpotifyRead(text: string) {
  const [state, setState] = useState<ReadState>({ phase: 'reading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    const read = async () => {
      const result = await readSpotifyLink(text);
      if (!result.ok) return { phase: 'error' as const, error: result.error };
      const origin = await importedBefore(result.playlists);
      return { phase: 'ready' as const, items: result.playlists, origin };
    };
    setState({ phase: 'reading' });
    void read().then((next) => {
      if (alive) setState(next);
    });
    return () => {
      alive = false;
    };
  }, [text, attempt]);
  return { state, retry: () => setAttempt((n) => n + 1) };
}

function displayName(items: readonly ReadPlaylist[]): string {
  const name = items[0]?.playlist.name ?? '';
  return items.length > 1 ? name.replace(/ · \d+$/, '') : name;
}

async function startImport(
  items: ReadPlaylist[],
  skippedKeys: string[],
  refreshOf: string | null,
): Promise<void> {
  const { add } = useSpotifyImport.getState();
  if (!refreshOf) return add(items, { skippedKeys });
  // A link is read from Spotify's embed, which lists far fewer songs than fit in one playlist, so
  // merging expects a single part. The loop is there because a refresh takes one part per call.
  for (const item of items) await add([item], { refreshOf, skippedKeys });
}

function useSubmit(name: string, origin: PlaylistOrigin | null, onClose: () => void) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [notReady, setNotReady] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const run = async (items: ReadPlaylist[], skippedKeys: string[]): Promise<boolean> => {
    if (!isNative) {
      return useParcel.getState().sendSpotify(
        items.map((i) => i.playlist),
        skippedKeys,
      );
    }
    await startImport(items, skippedKeys, origin?.playlistId ?? null);
    toast(t('imp.pick.started', { name }));
    return true;
  };

  const dismiss = async (skippedKeys: string[]): Promise<boolean> => {
    if (!origin) return false;
    // saveOrigin joins these keys with the ones already stored.
    await saveOrigin({ ...origin, handledKeys: skippedKeys, updatedAt: Date.now() });
    toast(t('imp.pick.dismissed'));
    return true;
  };

  const submit = async (all: ReadPlaylist[], selected: ReadonlySet<number>) => {
    const { items, skippedKeys } = pickTracks(all, selected);
    const action = pickAction(selected.size, origin !== null);
    if (action === 'none') return;
    if (!isNative && !hubAvailable()) return setNotReady(true);
    setBusy(true);
    try {
      // Another link may have replaced this sheet meanwhile: that one stays on screen.
      const done =
        action === 'dismiss' ? await dismiss(skippedKeys) : await run(items, skippedKeys);
      if (done && alive.current) onClose();
    } catch (err) {
      console.error(`Could not ${action} the songs of the shared Spotify playlist`, err);
      toast(t(action === 'dismiss' ? 'imp.pick.dismissFailed' : 'imp.pick.failed'), 'error');
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  return { busy, notReady, submit };
}

function useErrorHandler(retry: () => void, onClose: () => void) {
  const [, navigate] = useLocation();
  return (action: NonNullable<ErrorAction['action']>) => {
    if (action === 'retry' || action === 'updateApp') return retry();
    onClose();
    if (action === 'guideMakePublic') navigate('/spotify?guide=makePublic');
    else if (action === 'file') navigate('/spotify');
    else useImportHelp.getState().show();
  };
}

function Actions({ children }: { children: ReactNode }) {
  return <div className="share-in-actions">{children}</div>;
}

function ReadFailed({
  error,
  onAction,
  onClose,
}: {
  error: ReadError;
  onAction: (action: NonNullable<ErrorAction['action']>) => void;
  onClose: () => void;
}) {
  const t = useT();
  const { text, action, actionLabel } = errorAction(error);
  return (
    <>
      <p className="share-in-text" role="alert">
        {t(text)}
      </p>
      <Actions>
        <button type="button" className="btn" onClick={onClose}>
          {t('common.cancel')}
        </button>
        {action && actionLabel && (
          <button type="button" className="btn primary" onClick={() => onAction(action)}>
            {t(actionLabel)}
          </button>
        )}
      </Actions>
    </>
  );
}

function AlreadyImported({
  origin,
  onMerge,
  onNew,
  onClose,
}: {
  origin: PlaylistOrigin;
  onMerge: () => void;
  onNew: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const name =
    useLibrary((s) => s.playlists.find((p) => p.id === origin.playlistId)?.name) ??
    origin.sourceName;
  return (
    <>
      <div className="row">
        <GeneratedArt seed={name} kind="playlist" className="dl-thumb" />
        <div className="grow share-pick-info">
          <div className="card-title">{t('imp.dup.title')}</div>
          <div className="muted small">{t('imp.dup.text', { name })}</div>
        </div>
      </div>
      <button type="button" className="btn primary" onClick={onMerge}>
        {t('imp.dup.merge')}
      </button>
      <p className="muted small share-pick-hint">{t('imp.dup.mergeHint')}</p>
      <button type="button" className="btn" onClick={onNew}>
        {t('imp.dup.new')}
      </button>
      <p className="muted small share-pick-hint">{t('imp.dup.newHint')}</p>
      <Actions>
        <button type="button" className="btn" onClick={onClose}>
          {t('common.cancel')}
        </button>
      </Actions>
    </>
  );
}

function SelectionHeader({ items, onClose }: { items: ReadPlaylist[]; onClose: () => void }) {
  const t = useT();
  const [, navigate] = useLocation();
  const name = displayName(items);
  const openFile = () => {
    onClose();
    navigate('/spotify');
  };
  return (
    <>
      <div className="row">
        <GeneratedArt seed={name} kind="playlist" className="dl-thumb" />
        <div className="grow share-pick-info">
          <div className="card-title">{name}</div>
          <div className="muted small">
            {t('imp.pick.count', { count: flattenTracks(items).length })}
          </div>
        </div>
      </div>
      {items.some((i) => i.maybeTruncated) && (
        <div className="row small share-pick-bar">
          <span>{t('imp.pick.truncated')}</span>
          <button type="button" className="btn small" onClick={openFile}>
            {t('imp.pick.truncatedAction')}
          </button>
        </div>
      )}
    </>
  );
}

function NotReady() {
  const t = useT();
  return (
    <p className="small" role="alert">
      {t('spSend.err.notReady')}{' '}
      <a href={RELEASES_URL} target="_blank" rel="noreferrer">
        {t('android.download')}
      </a>
    </p>
  );
}

function SubmitLabel({ count, merging }: { count: number; merging: boolean }) {
  const t = useT();
  if (pickAction(count, merging) === 'dismiss') {
    return (
      <>
        <X size={16} aria-hidden />
        {t('imp.pick.dismiss')}
      </>
    );
  }
  return (
    <>
      {isNative ? <Download size={16} aria-hidden /> : <Send size={16} aria-hidden />}
      {isNative ? t('imp.pick.download', { count }) : t('imp.pick.send')}
    </>
  );
}

function Selection({
  items,
  origin,
  onClose,
}: {
  items: ReadPlaylist[];
  /** The playlist these songs are merged into; null when a new one is created. */
  origin: PlaylistOrigin | null;
  onClose: () => void;
}) {
  const t = useT();
  const tracks = useMemo(() => flattenTracks(items), [items]);
  const [selected, setSelected] = useState(() => new Set(tracks.keys()));
  const { busy, notReady, submit } = useSubmit(displayName(items), origin, onClose);
  const merging = origin !== null;
  return (
    <>
      <SelectionHeader items={items} onClose={onClose} />
      <SpotifyPickList tracks={tracks} selected={selected} onChange={setSelected} />
      <p className="muted small share-pick-hint">{t('imp.pick.note')}</p>
      {notReady && <NotReady />}
      <Actions>
        <button type="button" className="btn small" onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button
          type="button"
          className="btn primary small"
          disabled={busy || pickAction(selected.size, merging) === 'none'}
          onClick={() => void submit(items, selected)}
        >
          <SubmitLabel count={selected.size} merging={merging} />
        </button>
      </Actions>
    </>
  );
}

function newOnly(items: readonly ReadPlaylist[], origin: PlaylistOrigin): ReadPlaylist[] {
  return items
    .map((item) => ({ ...item, playlist: onlyNewTracks(item.playlist, origin) }))
    .filter((item) => item.playlist.tracks.length > 0);
}

function Ready({
  items,
  origin,
  onClose,
}: {
  items: ReadPlaylist[];
  origin: PlaylistOrigin | null;
  onClose: () => void;
}) {
  const t = useT();
  const [choice, setChoice] = useState<'merge' | 'new' | null>(origin ? null : 'new');
  const fresh = useMemo(() => (origin ? newOnly(items, origin) : []), [items, origin]);

  if (origin && choice === null) {
    return (
      <AlreadyImported
        origin={origin}
        onMerge={() => setChoice('merge')}
        onNew={() => setChoice('new')}
        onClose={onClose}
      />
    );
  }
  if (!origin || choice !== 'merge') {
    return <Selection items={items} origin={null} onClose={onClose} />;
  }
  if (fresh.length > 0) {
    return <Selection items={fresh} origin={origin} onClose={onClose} />;
  }
  return (
    <>
      <p className="share-in-text">{t('imp.dup.nothingNew')}</p>
      <Actions>
        <button type="button" className="btn primary" onClick={onClose}>
          {t('common.close')}
        </button>
      </Actions>
    </>
  );
}

/** A shared Spotify playlist: pick songs, then download them (phone) or send them (computer). */
export function SpotifyPicker({ text, onClose }: { text: string; onClose: () => void }) {
  const t = useT();
  const { state, retry } = useSpotifyRead(text);
  const onAction = useErrorHandler(retry, onClose);
  // Rendered on <body> so it sits above the tab bar and the player, like the other sheets.
  return createPortal(
    <div className="backdrop" onClick={onClose}>
      <div className="sheet dl-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal>
        {state.phase === 'reading' && (
          <div className="row muted small dl-status" role="status">
            <LoaderCircle className="spin" size={16} aria-hidden /> {t('imp.pick.reading')}
          </div>
        )}
        {state.phase === 'error' && (
          <ReadFailed error={state.error} onAction={onAction} onClose={onClose} />
        )}
        {state.phase === 'ready' && (
          <Ready items={state.items} origin={state.origin} onClose={onClose} />
        )}
      </div>
    </div>,
    document.body,
  );
}
