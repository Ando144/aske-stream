import { useState } from 'react';
import { ChevronLeft, ListPlus, Play } from 'lucide-react';
import { Link, Redirect } from 'wouter';
import { MixArt } from '../components/mixes/MixArt';
import { MIX_TITLES, useMixStatusText } from '../components/mixes/MixCards';
import { MixRow } from '../components/mixes/MixRow';
import { ShuffleToggle } from '../components/ShuffleToggle';
import { songCount, useT } from '../i18n';
import { formatLongDuration } from '../lib/format';
import { isCurrent } from '../mixes/cycle';
import { MIX_KINDS, type Mix, type MixKind } from '../mixes/types';
import { isNative } from '../native/platform';
import type { LocalTrack } from '../storage/types';
import { useLibrary } from '../stores/library';
import { useMixes } from '../stores/mixes';
import { usePrefs } from '../stores/prefs';
import { useSimilar } from '../stores/similar';
import '../mixes.css';

const isMixKind = (value: string): value is MixKind =>
  (MIX_KINDS as readonly string[]).includes(value);

export function MixView({ kind }: { kind: string }) {
  const enabled = usePrefs((s) => s.mixesEnabled);
  if (!isNative || !enabled || !isMixKind(kind)) return <Redirect to="/playlists" />;
  return <MixPage kind={kind} />;
}

function MixPage({ kind }: { kind: MixKind }) {
  const t = useT();
  const mix = useMixes((s) => s.mixes[kind]);
  const status = useMixes((s) => s.status[kind]);
  const statusText = useMixStatusText(kind);
  // A library too small for mixes has no card, so there is nothing to show here either.
  if (status === 'small') return <Redirect to="/playlists" />;

  return (
    <div className="page">
      <Link href="/playlists" className="icon-btn" aria-label={t('common.back')}>
        <ChevronLeft size={24} />
      </Link>
      {mix ? (
        <MixContent mix={mix} />
      ) : (
        <>
          <header className="collection-header">
            <div className="collection-art single">
              <MixArt kind={kind} />
            </div>
            <div className="grow">
              <div className="muted small">{t('nav.playlists')}</div>
              <h1>{t(MIX_TITLES[kind])}</h1>
            </div>
          </header>
          <p className="empty">{statusText}</p>
        </>
      )}
    </div>
  );
}

/** The songs of a mix that still exist, own or suggested. */
function useMixTracks(mix: Mix): LocalTrack[] {
  const own = useLibrary((s) => s.tracks);
  const suggested = useSimilar((s) => s.tracks);
  return mix.ids.map((id) => own[id] ?? suggested[id]).filter((tr): tr is LocalTrack => !!tr);
}

function MixContent({ mix }: { mix: Mix }) {
  const t = useT();
  const tracks = useMixTracks(mix);
  const totalMs = tracks.reduce((sum, tr) => sum + tr.durationMs, 0);
  const newIds = new Set(mix.newIds);
  const play = (startId: string | null) => useMixes.getState().play(mix.kind, startId);

  return (
    <>
      <header className="collection-header">
        <div className="collection-art single">
          <MixArt kind={mix.kind} />
        </div>
        <div className="grow">
          <div className="muted small">{t('nav.playlists')}</div>
          <h1>{t(MIX_TITLES[mix.kind])}</h1>
          <div className="muted small">
            {songCount(t, tracks.length)} · {formatLongDuration(totalMs)}
          </div>
        </div>
      </header>

      <div className="collection-actions">
        <button
          className="play-fab"
          onClick={() => play(null)}
          disabled={!tracks.length}
          aria-label={t('common.play')}
        >
          <Play size={24} fill="currentColor" style={{ marginLeft: 2 }} />
        </button>
        <ShuffleToggle />
        <span className="grow" />
        <SaveButton kind={mix.kind} disabled={!tracks.length} />
      </div>
      {!isCurrent(mix, Date.now()) && (
        <p className="muted small mix-note">{t('mixes.previousHint')}</p>
      )}
      <p className="muted small mix-note">{t('mixes.note')}</p>

      <div className="track-list" role="list">
        {tracks.map((tr) => (
          <MixRow key={tr.id} track={tr} isNew={newIds.has(tr.id)} onPlay={() => play(tr.id)} />
        ))}
      </div>
    </>
  );
}

function SaveButton({ kind, disabled }: { kind: MixKind; disabled: boolean }) {
  const t = useT();
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      await useMixes.getState().saveAsPlaylist(kind);
    } finally {
      setSaving(false);
    }
  };
  return (
    <button className="btn small" onClick={() => void save()} disabled={disabled || saving}>
      <ListPlus size={16} /> {t('mixes.save')}
    </button>
  );
}
