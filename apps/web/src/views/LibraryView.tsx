import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { CircleCheck, Library, Play, Search, Timer } from 'lucide-react';
import { Link, useSearch } from 'wouter';
import { isNative } from '../native/platform';
import { songCount, useT } from '../i18n';
import { formatBytes, formatLongDuration, normalizeText } from '../lib/format';
import { loadValue, savePref } from '../lib/storage';
import { LIBRARY_CYCLE_KEY } from '../player/shuffleCycle';
import { useAllTracks, useLibrary, useMainLibraryTracks } from '../stores/library';
import { useOffline } from '../stores/offline';
import { usePlayer } from '../stores/player';
import { useUi } from '../stores/ui';
import { ImportButton } from '../components/ImportButton';
import { TrackList } from '../components/TrackList';
import { useSetup } from '../stores/setup';
import { SettingsLink } from '../components/SettingsLink';
import { ScreenTip } from '../components/ScreenTip';
import { FirstSteps } from '../components/FirstSteps';
import { CopyPanel } from '../components/CopyPanel';
import { NoticesAskCard } from '../components/home/NoticesAskCard';
import { RecapReadyCard } from '../components/home/RecapReadyCard';
import { UpdateCard } from '../components/home/UpdateCard';
import { chooseHomeCard, pendingVersion, shouldAskNotices } from '../notices/homeCard';
import { readyRecap } from '../stats/ready';
import { useNotices } from '../stores/notices';
import { recapVisible, useStats } from '../stores/stats';
import { useUpdater } from '../stores/updater';
import { ShuffleToggle } from '../components/ShuffleToggle';
import { SortMenu } from '../components/SortMenu';

type Filter = 'all' | 'liked' | 'downloaded';
type Sort = 'recent' | 'title' | 'artist';

/** At most one card on the home screen; nothing at all when there is nothing to say. */
function HomeCardSlot({ picking }: { picking: boolean }) {
  const version = useUpdater(pendingVersion);
  const notices = useNotices();
  const recapOn = useStats((s) => recapVisible(s.consent));

  useEffect(() => {
    void useNotices.getState().refreshGranted();
    void useNotices.getState().refreshPlayMonths();
  }, []);

  const now = Date.now();
  const recaps = notices.recaps && recapOn;
  const card = chooseHomeCard({
    picking,
    version,
    postponed: notices.postponed,
    recap: recaps ? readyRecap(notices.playMonths ?? [], now) : null,
    dismissed: notices.dismissed,
    ask: shouldAskNotices({ ...notices, native: isNative, wanted: notices.updates || recaps }),
    now,
  });

  if (!card) return null;
  if (card.kind === 'update') return <UpdateCard version={card.version} />;
  if (card.kind === 'recap') return <RecapReadyCard recap={card.recap} />;
  return <NoticesAskCard />;
}

export function LibraryView() {
  const t = useT();
  const all = useAllTracks();
  const main = useMainLibraryTracks();
  const loaded = useLibrary((s) => s.loaded);
  const error = useLibrary((s) => s.error);
  const entries = useOffline((s) => s.entries);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>(() => loadValue<Sort>('library-sort', 'recent'));
  const deferredQuery = useDeferredValue(query);
  const home = useSetup((s) => s.config?.home);
  const selecting = useUi((s) => s.selection !== null);
  const target = useUi((s) => s.selectionTarget);
  const playlists = useLibrary((s) => s.playlists);
  const search = useSearch();
  const searchInput = useRef<HTMLInputElement>(null);

  // The widget's «Search» opens the library as /?focus=search.
  useEffect(() => {
    if (new URLSearchParams(search).get('focus') === 'search') searchInput.current?.focus();
  }, [search, loaded]);

  // "Add songs" from a playlist opens the library in picking mode: ?addTo=<playlistId>
  useEffect(() => {
    const addTo = new URLSearchParams(search).get('addTo');
    const pl = addTo ? playlists.find((p) => p.id === addTo) : undefined;
    if (pl) useUi.getState().startSelection(undefined, { playlistId: pl.id, name: pl.name });
  }, [search, playlists]);

  const tracks = useMemo(() => {
    const q = normalizeText(deferredQuery.trim());
    // Searching looks everywhere, including playlists taken out of the main library.
    let list = q ? all.filter((tr) => tr.kind !== 'podcast') : main;
    if (filter === 'liked') list = list.filter((tr) => tr.likedAt !== null);
    if (filter === 'downloaded') list = list.filter((tr) => entries[tr.id]);
    if (q) {
      list = list.filter((tr) => normalizeText(`${tr.title} ${tr.artist} ${tr.album}`).includes(q));
    }
    if (sort === 'title') list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sort === 'artist') {
      list = [...list].sort(
        (a, b) => a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title),
      );
    }
    return list;
  }, [all, main, filter, entries, deferredQuery, sort]);

  const totalMs = useMemo(() => tracks.reduce((sum, tr) => sum + tr.durationMs, 0), [tracks]);
  const totalBytes = useMemo(
    () => tracks.reduce((sum, tr) => sum + (tr.sizeBytes || 0), 0),
    [tracks],
  );
  const ids = useMemo(() => tracks.map((tr) => tr.id), [tracks]);
  const normalizedQuery = normalizeText(deferredQuery.trim());
  const context = {
    label: t('nav.library'),
    path: '/',
    ...(filter === 'all' && !normalizedQuery ? { live: 'library' as const } : {}),
    cycleKey: LIBRARY_CYCLE_KEY,
  };
  const play = (startId: string | null) =>
    usePlayer.getState().playTracks(ids, startId, { context });
  const sortOptions: { value: Sort; label: string; short: string }[] = [
    { value: 'recent', label: t('library.sortRecent'), short: t('library.sortShortRecent') },
    { value: 'title', label: t('library.sortTitle'), short: t('library.sortShortTitle') },
    { value: 'artist', label: t('library.sortArtist'), short: t('library.sortShortArtist') },
  ];

  return (
    <div className="page">
      <header className="page-header">
        <h1>{t('library.title')}</h1>
        <div className="row">
          {isNative && (
            <Link href="/study" className="btn small" aria-label={t('nav.study')}>
              <Timer size={16} aria-hidden />
              <span className="hide-narrow">{t('nav.study')}</span>
            </Link>
          )}
          {(home === 'device' || home === 'drive') && <ImportButton />}
          <SettingsLink />
        </div>
      </header>
      <HomeCardSlot picking={target !== null} />
      <ScreenTip id="library" text="tips.library" helpId="queue" />

      {target && <div className="banner accent">{t('select.pickHint', { name: target.name })}</div>}

      {loaded && <FirstSteps />}
      <CopyPanel compact />
      {loaded && all.length === 0 ? (
        <div className="empty">
          <Library size={40} />
          <h2>{t('library.empty')}</h2>
          {home === 'device' ? (
            <p className="small">{t('library.emptyDevice')}</p>
          ) : home === 'drive' ? (
            <p className="small">{t('library.emptyDrive')}</p>
          ) : (
            <p className="small">{t('library.emptyHint')}</p>
          )}
          {error && <p className="error-text">{error}</p>}
        </div>
      ) : (
        <>
          <div className="search">
            <Search size={18} />
            <input
              ref={searchInput}
              className="input"
              type="search"
              value={query}
              placeholder={t('library.search')}
              aria-label={t('library.search')}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="chips" style={{ margin: '12px 0 4px' }}>
            {(['all', 'liked', 'downloaded'] as const).map((f) => (
              <button
                key={f}
                className={`chip${filter === f ? ' active' : ''}`}
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
              >
                {t(
                  f === 'all'
                    ? 'library.filterAll'
                    : f === 'liked'
                      ? 'library.filterLiked'
                      : 'library.filterDownloaded',
                )}
              </button>
            ))}
          </div>

          <div className="collection-actions">
            <button
              className="play-fab"
              onClick={() => play(null)}
              disabled={!ids.length}
              aria-label={t('common.play')}
            >
              <Play size={24} fill="currentColor" style={{ marginLeft: 2 }} />
            </button>
            <ShuffleToggle />
            <button
              className={`btn small${selecting ? ' on' : ''}`}
              onClick={() =>
                selecting ? useUi.getState().endSelection() : useUi.getState().startSelection()
              }
              aria-pressed={selecting}
              disabled={!ids.length}
            >
              <CircleCheck size={18} /> {t('select.start')}
            </button>
            <span className="grow" />
            <SortMenu
              value={sort}
              options={sortOptions}
              label={t('library.sort')}
              onChange={(value) => {
                setSort(value);
                savePref('library-sort', value);
              }}
            />
          </div>
          <p className="muted small" style={{ margin: '0 0 6px' }}>
            {songCount(t, tracks.length)} · {formatLongDuration(totalMs)} ·{' '}
            {formatBytes(totalBytes)}
          </p>

          {tracks.length === 0 ? (
            loaded && <p className="empty">{t('library.noResults')}</p>
          ) : (
            <TrackList tracks={tracks} onPlay={(id) => play(id)} />
          )}
        </>
      )}
    </div>
  );
}
