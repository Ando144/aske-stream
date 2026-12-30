import { create } from 'zustand';
import { loadPref, savePref } from '../lib/storage';

export type ThemeMode = 'system' | 'dark' | 'light';

interface Prefs {
  theme: ThemeMode;
  /** Play button plays songs available offline first, then streams the rest. */
  dataSaver: boolean;
  /** Look up song lyrics on LRCLIB. */
  lyricsEnabled: boolean;
  /** Seconds of overlap between songs; 0 means no transition. */
  crossfadeSeconds: number;
  /** Similar songs may also mix in songs from the user's own library. */
  similarIncludeOwn: boolean;
  /** Prepare the daily and weekly mixes and download their songs ahead. */
  mixesEnabled: boolean;
  /** Mixes may also download on mobile data, not only on Wi-Fi. */
  mixesOnMobileData: boolean;
}

interface PrefsState extends Prefs {
  set: (patch: Partial<Prefs>) => void;
}

const DEFAULTS: Prefs = {
  theme: 'system',
  dataSaver: false,
  lyricsEnabled: true,
  crossfadeSeconds: 0,
  similarIncludeOwn: false,
  mixesEnabled: true,
  mixesOnMobileData: false,
};

const media = window.matchMedia?.('(prefers-color-scheme: light)');

/** Applies the theme to <html> so CSS variables switch instantly. */
function applyTheme(p: Prefs) {
  const light = p.theme === 'light' || (p.theme === 'system' && media?.matches);
  const root = document.documentElement;
  root.dataset.theme = light ? 'light' : 'dark';
  delete root.dataset.palette;
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg || '#14110f');
}

/** Reads the stored prefs, dropping settings that no longer exist so they are not saved again. */
function storedPrefs(): Partial<Prefs> {
  const { normalizeVolume: _removed, ...prefs } = loadPref<
    Partial<Prefs> & { normalizeVolume?: boolean }
  >('prefs', {});
  return prefs;
}

export const usePrefs = create<PrefsState>((set, get) => ({
  ...DEFAULTS,
  ...storedPrefs(),
  set(patch) {
    const next = { ...get(), ...patch };
    const { set: _set, ...prefs } = next;
    savePref('prefs', prefs);
    set(patch);
    applyTheme(prefs);
  },
}));

applyTheme(usePrefs.getState());
media?.addEventListener('change', () => applyTheme(usePrefs.getState()));
