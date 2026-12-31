import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Heart, LoaderCircle, Search } from 'lucide-react';
import { Link, useSearch } from 'wouter';
import type { CatalogCountry, CatalogStation, CatalogTag } from '@aske/shared';
import { useI18n, useT } from '../i18n';
import { countryName, defaultCountry } from '../lib/radioGenres';
import { savePref } from '../lib/storage';
import { usePlayer } from '../stores/player';
import { catalog, catalogToItem, useRadio } from '../stores/radio';
import { useUi } from '../stores/ui';
import { StationRow } from '../components/radio/StationRow';
import { SettingsLink } from '../components/SettingsLink';
import '../radioHome.css';

type Order = 'votes' | 'trend' | 'clickcount' | 'name';
const PAGE = 30;

interface Filters {
  query: string;
  country: string;
  tag: string;
  order: Order;
}

function useCatalogSearch({ query, country, tag, order }: Filters) {
  const [results, setResults] = useState<CatalogStation[]>([]);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const fetchPage = (nextOffset: number) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(false);
    catalog
      .search(
        { q: query.trim(), country, tag, order, offset: nextOffset, limit: PAGE },
        controller.signal,
      )
      .then((page) => {
        setResults((prev) => (nextOffset === 0 ? page : [...prev, ...page]));
        setOffset(nextOffset);
        setHasMore(page.length >= PAGE - 5);
      })
      .catch((err: Error) => {
        if (err.name === 'AbortError') return;
        console.warn('Station search failed', err);
        setError(true);
      })
      .finally(() => {
        if (abortRef.current === controller) setLoading(false);
      });
  };

  // Debounced search whenever a filter changes.
  useEffect(() => {
    const timer = setTimeout(() => fetchPage(0), query ? 350 : 0);
    return () => clearTimeout(timer);
  }, [query, country, tag, order]);

  return {
    results,
    loading,
    error,
    hasMore,
    retry: () => fetchPage(0),
    more: () => fetchPage(offset + PAGE),
  };
}

/** Genres and countries of the catalog; without them the filters just offer less. */
function useFilterLists() {
  const [tags, setTags] = useState<CatalogTag[]>([]);
  const [countries, setCountries] = useState<CatalogCountry[]>([]);
  useEffect(() => {
    const skip = (err: unknown) => console.warn('Catalog filters unavailable', err);
    catalog.tags().then(setTags).catch(skip);
    catalog.countries().then(setCountries).catch(skip);
  }, []);
  return { tags, countries };
}

interface FilterProps {
  filters: Filters;
  set: (patch: Partial<Filters>) => void;
}

function CountryAndOrder({
  filters,
  set,
  countries,
}: FilterProps & { countries: CatalogCountry[] }) {
  const t = useT();
  const language = useI18n((s) => s.language);
  const { country, order } = filters;
  return (
    <div className="row wrap radio-selects">
      <select
        className="select grow"
        value={country}
        aria-label={t('radioHome.country')}
        onChange={(e) => {
          set({ country: e.target.value });
          savePref('radio-country', e.target.value);
        }}
      >
        <option value="">{t('radio.allCountries')}</option>
        {countries.map((c) => (
          <option key={c.code} value={c.code}>
            {countryName(c.code, language)} ({c.stationCount})
          </option>
        ))}
        {country && !countries.some((c) => c.code === country) && (
          <option value={country}>{countryName(country, language)}</option>
        )}
      </select>
      <select
        className="select"
        value={order}
        aria-label={t('radioHome.order')}
        onChange={(e) => set({ order: e.target.value as Order })}
      >
        <option value="votes">{t('radio.orderVotes')}</option>
        <option value="trend">{t('radio.orderTrend')}</option>
        <option value="clickcount">{t('radio.orderClicks')}</option>
        <option value="name">{t('radio.orderName')}</option>
      </select>
    </div>
  );
}

/** `first`: the genre the screen was opened with, kept in sight at the start. */
function TagChips({
  filters,
  set,
  tags,
  first,
}: FilterProps & { tags: CatalogTag[]; first: string }) {
  const t = useT();
  const names = tags.map((tg) => tg.name).filter((name) => name !== first);
  if (first) names.unshift(first);
  return (
    <div className="chips radio-chips">
      <button
        className={`chip${filters.tag === '' ? ' active' : ''}`}
        onClick={() => set({ tag: '' })}
      >
        {t('radio.allGenres')}
      </button>
      {names.map((name) => (
        <button
          key={name}
          className={`chip${filters.tag === name ? ' active' : ''}`}
          onClick={() => set({ tag: filters.tag === name ? '' : name })}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

type Search = ReturnType<typeof useCatalogSearch>;

function LikeButton({ station, liked }: { station: Search['results'][number]; liked: boolean }) {
  const t = useT();
  return (
    <button
      className={`icon-btn${liked ? ' on' : ''}`}
      onClick={() => void useRadio.getState().toggleCatalogLike(station)}
      aria-label={liked ? t('radio.unlike') : t('radio.like')}
      aria-pressed={liked}
    >
      <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
    </button>
  );
}

function Results({ search }: { search: Search }) {
  const t = useT();
  const saved = useRadio((s) => s.stations);
  const playingKey = usePlayer((s) => (s.mode === 'radio' ? s.station?.key : undefined));
  const { results, loading, error, hasMore } = search;
  const likedUuids = useMemo(() => new Set(saved.map((s) => s.rbUuid)), [saved]);
  const items = useMemo(() => results.map(catalogToItem), [results]);
  return (
    <>
      <div className="radio-rows">
        {results.map((st, i) => (
          <StationRow
            key={st.rbUuid}
            item={items[i]!}
            playing={playingKey === st.rbUuid}
            onPlay={() => usePlayer.getState().playStation(items[i]!, items)}
          >
            <LikeButton station={st} liked={likedUuids.has(st.rbUuid)} />
          </StationRow>
        ))}
      </div>
      {loading && (
        <div className="empty">
          <LoaderCircle className="spin" />
        </div>
      )}
      {error && (
        <div className="empty">
          <p>{t('radio.catalogError')}</p>
          <button className="btn" onClick={search.retry}>
            {t('common.retry')}
          </button>
        </div>
      )}
      {!loading && !error && results.length === 0 && (
        <p className="empty">{t('radio.noResults')}</p>
      )}
      {!loading && hasMore && (
        <button className="btn radio-more" onClick={search.more}>
          {t('radio.loadMore')}
        </button>
      )}
    </>
  );
}

function CatalogBrowser({
  filters,
  set,
  first,
  focusSearch,
}: FilterProps & { first: string; focusSearch: boolean }) {
  const t = useT();
  const { tags, countries } = useFilterLists();
  const search = useCatalogSearch(filters);
  return (
    <>
      <div className="search">
        <Search size={18} />
        <input
          className="input"
          type="search"
          value={filters.query}
          autoFocus={focusSearch}
          placeholder={t('radio.search')}
          aria-label={t('radio.search')}
          onChange={(e) => set({ query: e.target.value })}
        />
      </div>
      <CountryAndOrder filters={filters} set={set} countries={countries} />
      <TagChips filters={filters} set={set} tags={tags} first={first} />
      <Results search={search} />
    </>
  );
}

/** The whole catalog: `?tag=` opens it filtered and `?focus=search` ready to type. */
export function RadioExploreView() {
  const t = useT();
  const online = useUi((s) => s.online);
  const params = new URLSearchParams(useSearch());
  const [first] = useState(() => params.get('tag') ?? '');
  // Kept here so a lost connection does not forget what was being searched.
  const [filters, setFilters] = useState<Filters>(() => ({
    query: '',
    country: defaultCountry(),
    tag: first,
    order: 'votes',
  }));
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));

  useEffect(() => {
    // For the hearts, when this is the first radio screen opened.
    void useRadio.getState().load();
  }, []);

  return (
    <div className="page radio-page">
      <header className="page-header radio-sub-header">
        <Link href="/radio" className="icon-btn" aria-label={t('radioHome.back')}>
          <ArrowLeft size={22} />
        </Link>
        <h1>{t('radio.catalog')}</h1>
        <div className="header-actions">
          <SettingsLink />
        </div>
      </header>
      {online ? (
        <CatalogBrowser
          filters={filters}
          set={set}
          first={first}
          focusSearch={params.get('focus') === 'search'}
        />
      ) : (
        <p className="muted">{t('radio.offline')}</p>
      )}
    </div>
  );
}
