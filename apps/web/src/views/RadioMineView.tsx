import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Heart, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link } from 'wouter';
import type { Station } from '@aske/shared';
import { useT } from '../i18n';
import { usePlayer } from '../stores/player';
import { stationToItem, useRadio } from '../stores/radio';
import { confirmDialog } from '../stores/ui';
import { AddStationSheet } from '../components/radio/AddStationSheet';
import { EditStationSheet } from '../components/radio/EditStationSheet';
import { StationRow } from '../components/radio/StationRow';
import { SettingsLink } from '../components/SettingsLink';
import '../radioHome.css';

function MineActions({ station, onEdit }: { station: Station; onEdit: () => void }) {
  const t = useT();
  const liked = station.likedAt !== null;
  const remove = async () => {
    const question = t('radio.removeConfirm', { name: station.name });
    if (await confirmDialog(question, t('common.delete'), true)) {
      await useRadio.getState().remove(station.id);
    }
  };
  return (
    <>
      <button
        className={`icon-btn${liked ? ' on' : ''}`}
        onClick={() => void useRadio.getState().toggleLike(station)}
        aria-label={liked ? t('radio.unlike') : t('radio.like')}
        aria-pressed={liked}
      >
        <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
      </button>
      {station.isCustom && (
        <>
          <button
            className="icon-btn"
            onClick={onEdit}
            aria-label={t('radioHome.edit', { name: station.name })}
          >
            <Pencil size={18} />
          </button>
          <button className="icon-btn" onClick={() => void remove()} aria-label={t('radio.remove')}>
            <Trash2 size={18} />
          </button>
        </>
      )}
    </>
  );
}

function MineHeader({ onAdd }: { onAdd: () => void }) {
  const t = useT();
  return (
    <header className="page-header radio-sub-header">
      <Link href="/radio" className="icon-btn" aria-label={t('radioHome.back')}>
        <ArrowLeft size={22} />
      </Link>
      <h1>{t('radio.myStations')}</h1>
      <div className="header-actions">
        <button
          className="radio-add"
          onClick={onAdd}
          aria-label={t('radio.addCustom')}
          title={t('radio.addCustom')}
        >
          <Plus size={22} />
        </button>
        <SettingsLink />
      </div>
    </header>
  );
}

/** Every saved station. */
export function RadioMineView() {
  const t = useT();
  const stations = useRadio((s) => s.stations);
  const loaded = useRadio((s) => s.loaded);
  const playingKey = usePlayer((s) => (s.mode === 'radio' ? s.station?.key : undefined));
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<Station | null>(null);
  const items = useMemo(() => stations.map(stationToItem), [stations]);

  useEffect(() => {
    void useRadio.getState().load();
  }, []);

  return (
    <div className="page radio-page">
      <MineHeader onAdd={() => setAddOpen(true)} />
      {loaded && stations.length === 0 && (
        <p className="muted small">{t('radioHome.favoritesEmpty')}</p>
      )}
      <div className="radio-rows">
        {stations.map((station, i) => {
          const item = items[i]!;
          return (
            <StationRow
              key={station.id}
              item={item}
              playing={playingKey === item.key}
              onPlay={() => usePlayer.getState().playStation(item, items)}
            >
              <MineActions station={station} onEdit={() => setEditing(station)} />
            </StationRow>
          );
        })}
      </div>
      {addOpen && <AddStationSheet onClose={() => setAddOpen(false)} />}
      {editing && <EditStationSheet station={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
