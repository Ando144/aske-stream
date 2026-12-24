import { Link } from 'wouter';
import { useT, type MessageKey } from '../../i18n';
import { isCurrent } from '../../mixes/cycle';
import { MIX_KINDS, type MixKind, type MixStatus } from '../../mixes/types';
import { isNative } from '../../native/platform';
import { useMixes } from '../../stores/mixes';
import { usePrefs } from '../../stores/prefs';
import { MixArt } from './MixArt';
import '../../mixes.css';

export const MIX_TITLES: Record<MixKind, MessageKey> = {
  daily: 'mixes.daily',
  weekly: 'mixes.weekly',
};

const MIX_HINTS: Record<MixKind, MessageKey> = {
  daily: 'mixes.dailyHint',
  weekly: 'mixes.weeklyHint',
};

const STATUS_KEYS: Partial<Record<MixStatus, MessageKey>> = {
  needsNetwork: 'mixes.needsNetwork',
  needsWifi: 'mixes.needsWifi',
  noSpace: 'mixes.noSpace',
  failed: 'mixes.failed',
};

/** What to say while there is no mix yet. */
export function useMixStatusText(kind: MixKind): string {
  const t = useT();
  const status = useMixes((s) => s.status[kind]);
  const progress = useMixes((s) => s.progress[kind]);
  if (status === 'downloading' && progress) return t('mixes.downloading', { ...progress });
  return t(STATUS_KEYS[status] ?? 'mixes.preparing');
}

/** The daily and weekly mixes at the top of Playlists (Android app only). */
export function MixCards() {
  const enabled = usePrefs((s) => s.mixesEnabled);
  if (!isNative || !enabled) return null;
  return (
    <div className="card-list mix-cards">
      {MIX_KINDS.map((kind) => (
        <MixCard key={kind} kind={kind} />
      ))}
    </div>
  );
}

function MixCard({ kind }: { kind: MixKind }) {
  const t = useT();
  const mix = useMixes((s) => s.mixes[kind]);
  const status = useMixes((s) => s.status[kind]);
  const statusText = useMixStatusText(kind);
  if (status === 'small') return null;

  const hint = () => t(isCurrent(mix, Date.now()) ? MIX_HINTS[kind] : 'mixes.previousHint');
  const body = (
    <>
      <MixArt kind={kind} size={56} />
      <div className="grow">
        <div className="card-title">{t(MIX_TITLES[kind])}</div>
        <div className="muted small">{mix ? hint() : statusText}</div>
      </div>
    </>
  );
  return mix ? (
    <Link href={`/mix/${kind}`} className="card-row">
      {body}
    </Link>
  ) : (
    <div className="card-row mix-pending">{body}</div>
  );
}
