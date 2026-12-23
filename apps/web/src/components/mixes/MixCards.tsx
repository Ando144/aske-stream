import { Link } from 'wouter';
import { useT, type MessageKey } from '../../i18n';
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

/** What to say while there is no mix yet. */
export function mixStatusKey(status: MixStatus): MessageKey {
  if (status === 'needsNetwork') return 'mixes.needsNetwork';
  if (status === 'failed') return 'mixes.failed';
  return 'mixes.preparing';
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
  if (status === 'small') return null;

  const body = (
    <>
      <MixArt kind={kind} size={56} />
      <div className="grow">
        <div className="card-title">{t(MIX_TITLES[kind])}</div>
        <div className="muted small">{t(mix ? MIX_HINTS[kind] : mixStatusKey(status))}</div>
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
