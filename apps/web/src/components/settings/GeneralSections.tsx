import {
  ChevronRight,
  Globe,
  Moon,
  Shuffle,
  Smartphone,
  Sun,
  SunMoon,
  WifiOff,
} from 'lucide-react';
import { Link } from 'wouter';
import { clearLyrics } from '../../lyrics/cache';
import { useLyrics } from '../../stores/lyrics';
import { usePlayer } from '../../stores/player';
import { usePrefs } from '../../stores/prefs';
import { isNative } from '../../native/platform';
import { LANGUAGES, useI18n, useT, type Language } from '../../i18n';

const THEME_OPTIONS = [
  { mode: 'light', Icon: Sun, label: 'settings.themeLight' },
  { mode: 'dark', Icon: Moon, label: 'settings.themeDark' },
  { mode: 'system', Icon: Smartphone, label: 'settings.themeAuto' },
] as const;

export function LanguageSection() {
  const t = useT();
  const language = useI18n((s) => s.language);
  const setLanguage = useI18n((s) => s.setLanguage);

  return (
    <div className="panel">
      <div className="setting">
        <Globe size={20} className="muted" />
        <label className="grow" htmlFor="lang">
          {t('settings.language')}
        </label>
        <select
          id="lang"
          className="select"
          value={language}
          onChange={(e) => setLanguage(e.target.value as Language)}
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export function AppearanceSection() {
  const t = useT();
  const prefs = usePrefs();

  return (
    <>
      <h2 className="section-title">{t('settings.appearance')}</h2>
      <div className="panel">
        <div className="setting theme-setting">
          <SunMoon size={20} className="muted" />
          <span className="grow">{t('settings.theme')}</span>
        </div>
        <div className="segmented theme-picker" role="radiogroup" aria-label={t('settings.theme')}>
          {THEME_OPTIONS.map(({ mode, Icon, label }) => (
            <button
              key={mode}
              role="radio"
              aria-checked={prefs.theme === mode}
              className={prefs.theme === mode ? 'active' : ''}
              onClick={() => prefs.set({ theme: mode })}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{t(label)}</span>
            </button>
          ))}
        </div>
        <p className="faint small">{t('settings.themeHint')}</p>
      </div>
    </>
  );
}

export function PlaybackSection() {
  const t = useT();
  const prefs = usePrefs();

  return (
    <>
      <h2 className="section-title">{t('settings.playback')}</h2>
      <div className="panel">
        <Link href="/offline" className="setting setting-link">
          <WifiOff size={20} className="muted" />
          <div className="grow">
            <div>{t('settings.offline')}</div>
            <div className="faint small">{t('settings.offlineHint')}</div>
          </div>
          <ChevronRight size={20} className="faint" />
        </Link>
        <div className="setting">
          <Shuffle size={20} className="muted" />
          <div className="grow faint small" id="reshuffle-hint">
            {t('settings.reshuffleHint')}
          </div>
          <button
            className="btn small"
            aria-describedby="reshuffle-hint"
            onClick={() => usePlayer.getState().reshuffle()}
          >
            {t('settings.reshuffle')}
          </button>
        </div>
        <div className="setting">
          <label className="grow" htmlFor="data-saver">
            <div>{t('settings.dataSaver')}</div>
            <div className="faint small">{t('settings.dataSaverHint')}</div>
          </label>
          <span className="toggle">
            <input
              id="data-saver"
              type="checkbox"
              role="switch"
              checked={prefs.dataSaver}
              onChange={(e) => prefs.set({ dataSaver: e.target.checked })}
            />
            <span />
          </span>
        </div>
        <div className="setting">
          <label className="grow" htmlFor="lyrics-enabled">
            <div>{t('lyrics.setting')}</div>
            <div className="faint small">{t('lyrics.settingHint')}</div>
          </label>
          <span className="toggle">
            <input
              id="lyrics-enabled"
              type="checkbox"
              role="switch"
              checked={prefs.lyricsEnabled}
              onChange={(e) => toggleLyrics(prefs, e.target.checked)}
            />
            <span />
          </span>
        </div>
        <div className="setting">
          <label className="grow" htmlFor="normalize-volume">
            <div>{t('settings.normalizeVolume')}</div>
            <div className="faint small">{t('settings.normalizeVolumeHint')}</div>
          </label>
          <span className="toggle">
            <input
              id="normalize-volume"
              type="checkbox"
              role="switch"
              checked={prefs.normalizeVolume}
              onChange={(e) => prefs.set({ normalizeVolume: e.target.checked })}
            />
            <span />
          </span>
        </div>
        {isNative && (
          <div className="setting">
            <label className="grow" htmlFor="similar-include-own">
              <div>{t('settings.similarIncludeOwn')}</div>
              <div className="faint small">{t('settings.similarIncludeOwnHint')}</div>
            </label>
            <span className="toggle">
              <input
                id="similar-include-own"
                type="checkbox"
                role="switch"
                checked={prefs.similarIncludeOwn}
                onChange={(e) => prefs.set({ similarIncludeOwn: e.target.checked })}
              />
              <span />
            </span>
          </div>
        )}
        <CrossfadeSetting />
      </div>
    </>
  );
}

function CrossfadeSetting() {
  const t = useT();
  const seconds = usePrefs((s) => s.crossfadeSeconds);
  const value = Math.min(12, Math.max(0, Math.round(seconds)));
  return (
    <div className="setting">
      <div className="grow">
        <label htmlFor="crossfade-seconds">{t('settings.crossfade')}</label>
        <div className="faint small">{t('settings.crossfadeHint')}</div>
        <input
          id="crossfade-seconds"
          type="range"
          min={0}
          max={12}
          step={1}
          value={value}
          onChange={(e) => usePrefs.getState().set({ crossfadeSeconds: Number(e.target.value) })}
        />
      </div>
      <span className="muted">
        {value === 0
          ? t('settings.crossfadeOff')
          : t('settings.crossfadeSeconds', { n: value, count: value })}
      </span>
    </div>
  );
}

function toggleLyrics(prefs: ReturnType<typeof usePrefs.getState>, enabled: boolean) {
  prefs.set({ lyricsEnabled: enabled });
  if (enabled) return;
  void clearLyrics();
  useLyrics.getState().reset();
}
