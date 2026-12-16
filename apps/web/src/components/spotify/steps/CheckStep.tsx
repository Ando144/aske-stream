import { SPOTIFY_LIMITS } from '@aske/shared/spotify/types';
import { X } from 'lucide-react';
import { songCount, useT } from '../../../i18n';
import { splitNotices, type SplitNotice } from '../../../spotify/readErrors';
import type { ReadPlaylist } from '../../../spotify/source';
import { GeneratedArt } from '../../art/GeneratedArt';
import { StepFrame } from './StartStep';

interface CheckStepProps {
  items: readonly ReadPlaylist[];
  onRemove(i: number): void;
  onConfirm(): void;
  onBack(): void;
  confirmLabel: string;
}

export function CheckStep({ items, onRemove, onConfirm, onBack, confirmLabel }: CheckStepProps) {
  const t = useT();
  return (
    <StepFrame
      title="spStart.check.title"
      text={items.length > 0 ? 'spStart.check.text' : 'spStart.check.none'}
      onBack={onBack}
    >
      {splitNotices(items).map((notice) => (
        <SplitExplanation key={notice.name} notice={notice} />
      ))}
      <ul className="sp-step-list">
        {items.map((item, i) => (
          <PlaylistRow
            key={`${i}:${item.playlist.name}`}
            item={item}
            onRemove={() => onRemove(i)}
          />
        ))}
      </ul>
      {items.length > 0 && (
        <button type="button" className="btn primary sp-step-main" onClick={onConfirm}>
          {confirmLabel}
        </button>
      )}
    </StepFrame>
  );
}

function SplitExplanation({ notice }: { notice: SplitNotice }) {
  const t = useT();
  return (
    <div className="sp-step-split">
      <p>
        {t('spStart.check.split', {
          name: notice.name,
          tracks: notice.tracks,
          max: SPOTIFY_LIMITS.playlistMaxTracks,
          count: notice.names.length,
        })}
      </p>
      <ul>
        {notice.names.map((name) => (
          <li key={name}>
            <GeneratedArt seed={name} kind="playlist" size={28} />
            <span>{name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PlaylistRow({ item, onRemove }: { item: ReadPlaylist; onRemove(): void }) {
  const t = useT();
  const { name, tracks } = item.playlist;
  return (
    <li className="card-row">
      <GeneratedArt seed={name} kind="playlist" size={48} />
      <div className="sp-step-info">
        <span className="card-title">{name}</span>
        <span className="faint small">{songCount(t, tracks.length)}</span>
        {item.maybeTruncated && <span className="faint small">{t('spStart.truncated.note')}</span>}
      </div>
      <button
        type="button"
        className="icon-btn"
        aria-label={t('spStart.check.remove', { name })}
        onClick={onRemove}
      >
        <X size={20} />
      </button>
    </li>
  );
}
