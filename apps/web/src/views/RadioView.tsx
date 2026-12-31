import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { LoaderCircle, Plus, Search } from 'lucide-react';
import { Link } from 'wouter';
import { useI18n, useT } from '../i18n';
import { countryName, defaultCountry } from '../lib/radioGenres';
import { usePlayer, type RadioItem } from '../stores/player';
import { catalog, catalogToItem, stationToItem, useRadio } from '../stores/radio';
import { useRadioRecents } from '../stores/radioRecents';
import { confirmDialog, useUi } from '../stores/ui';
import { AddStationSheet } from '../components/radio/AddStationSheet';
import { GenreCards } from '../components/radio/GenreCards';
import { StationCard } from '../components/radio/StationCard';
import { StationCircle } from '../components/radio/StationCircle';
import { ScreenTip } from '../components/ScreenTip';
import { SettingsLink } from '../components/SettingsLink';
import '../radioHome.css';

const RECENTS_SHOWN = 4;
const POPULAR_SHOWN = 6;

interface ListProps {
  playingKey: string | undefined;
}

const play = (item: RadioItem, list: RadioItem[]) => usePlayer.getState().playStation(item, list);

function Block({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="radio-block">
      <div className="radio-block-head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Favorites({ playingKey }: ListProps) {
  const t = useT();
  const stations = useRadio((s) => s.stations);
  const loaded = useRadio((s) => s.loaded);
  const items = useMemo(
    () => stations.filter((s) => s.likedAt !== null).map(stationToItem),
    [stations],
  );
  // Also without favourites: stations of your own stay reachable after unliking them.
  const seeAll = stations.length > 0 && (
    <Link href="/radio/mine" className="radio-link">
      {t('radioHome.seeAll')}
    </Link>
  );
  return (
    <Block title={t('radioHome.favorites')} action={seeAll}>
      {loaded && items.length === 0 && (
        <p className="muted small">{t('radioHome.favoritesEmpty')}</p>
      )}
      {items.length > 0 && (
        <div className="radio-circles">
          {items.map((item) => (
            <StationCircle
              key={item.key}
              item={item}
              playing={playingKey === item.key}
              onPlay={() => play(item, items)}
            />
          ))}
        </div>
      )}
    </Block>
  );
}

function Cards({ items, playingKey }: ListProps & { items: RadioItem[] }) {
  return (
    <div className="radio-grid">
      {items.map((item) => (
        <StationCard
          key={item.key}
          item={item}
          playing={playingKey === item.key}
          onPlay={() => play(item, items)}
        />
      ))}
    </div>
  );
}

function Recents({ playingKey }: ListProps) {
  const t = useT();
  const recents = useRadioRecents((s) => s.items);
  if (recents.length === 0) return null;
  const clear = async () => {
    const sure = await confirmDialog(t('radioHome.clearConfirm'), t('radioHome.clear'), true);
    if (sure) useRadioRecents.getState().clear();
  };
  return (
    <Block
      title={t('radioHome.recents')}
      action={
        <button className="radio-link" onClick={() => void clear()}>
          {t('radioHome.clear')}
        </button>
      }
    >
      <Cards items={recents.slice(0, RECENTS_SHOWN)} playingKey={playingKey} />
    </Block>
  );
}

function usePopular(country: string, online: boolean) {
  const [items, setItems] = useState<RadioItem[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!online) return;
    const controller = new AbortController();
    setStatus('loading');
    catalog
      .search(
        { country, order: 'clickcount', offset: 0, limit: POPULAR_SHOWN * 2 },
        controller.signal,
      )
      .then((page) => {
        if (controller.signal.aborted) return;
        setItems(page.slice(0, POPULAR_SHOWN).map(catalogToItem));
        setStatus('ready');
      })
      .catch((err: Error) => {
        if (controller.signal.aborted) return;
        console.warn('Popular stations unavailable', err);
        setStatus('error');
      });
    return () => controller.abort();
  }, [country, online, attempt]);

  return { items, status, retry: () => setAttempt((n) => n + 1) };
}

function Popular({ playingKey }: ListProps) {
  const t = useT();
  const language = useI18n((s) => s.language);
  const online = useUi((s) => s.online);
  const [country] = useState(defaultCountry);
  const { items, status, retry } = usePopular(country, online);
  const title = country
    ? t('radioHome.popularIn', { country: countryName(country, language) })
    : t('radioHome.popularWorld');
  return (
    <Block title={title}>
      {!online ? (
        <p className="muted small">{t('radioHome.popularOffline')}</p>
      ) : status === 'loading' ? (
        <div className="radio-wait">
          <LoaderCircle className="spin" />
        </div>
      ) : status === 'error' ? (
        <div className="radio-wait">
          <p className="muted small">{t('radio.catalogError')}</p>
          <button className="btn" onClick={retry}>
            {t('common.retry')}
          </button>
        </div>
      ) : items.length === 0 ? (
        <p className="muted small">{t('radio.noResults')}</p>
      ) : (
        <Cards items={items} playingKey={playingKey} />
      )}
    </Block>
  );
}

export function RadioView() {
  const t = useT();
  const online = useUi((s) => s.online);
  const playingKey = usePlayer((s) => (s.mode === 'radio' ? s.station?.key : undefined));
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    void useRadio.getState().load();
  }, []);

  return (
    <div className="page radio-page">
      <header className="page-header">
        <h1>{t('radio.title')}</h1>
        <div className="header-actions">
          <button
            className="radio-add"
            onClick={() => setAddOpen(true)}
            aria-label={t('radio.addCustom')}
            title={t('radio.addCustom')}
          >
            <Plus size={22} />
          </button>
          <SettingsLink />
        </div>
      </header>
      <ScreenTip id="radio" text="tips.radio" helpId="radio" />
      <Link href="/radio/explore?focus=search" className="radio-search">
        <Search size={18} />
        <span className="ellipsis">{t('radioHome.searchHint')}</span>
      </Link>
      <Favorites playingKey={playingKey} />
      <Recents playingKey={playingKey} />
      <Popular playingKey={playingKey} />
      <Block title={t('radioHome.genres')}>
        {online ? <GenreCards /> : <p className="muted small">{t('radioHome.genresOffline')}</p>}
      </Block>
      {addOpen && <AddStationSheet onClose={() => setAddOpen(false)} />}
    </div>
  );
}
