import { describe, expect, it } from 'vitest';
import { translate, type MessageKey } from '../src/i18n';
import { en } from '../src/i18n/en';
import {
  isSettingsSection,
  SECTION_INFO,
  SETTINGS_ITEMS,
  SETTINGS_SECTIONS,
  visibleItems,
  visibleSections,
  type SettingsContext,
} from '../src/settings/registry';
import { searchSettings } from '../src/settings/search';

const base: SettingsContext = {
  native: false,
  home: 'device',
  hasCloudflare: false,
  driveConnected: false,
  hub: true,
  learning: false,
  mixes: false,
  copyJob: false,
};

const ids = (ctx: Partial<SettingsContext> = {}) =>
  visibleItems({ ...base, ...ctx }).map((item) => item.id);

const EVERY_SETTING = {
  music: [
    'offline',
    'reshuffle',
    'data-saver',
    'lyrics',
    'similar-own',
    'crossfade',
    'taste',
    'taste-clear',
    'mixes',
    'mixes-data',
  ],
  library: [
    'storage-space',
    'copy-progress',
    'persistent',
    'storage-home',
    'copy-other',
    'drive-disconnect',
    'unpair',
    'sessions',
    'server-update',
    'other-device',
    'backup',
  ],
  recap: ['recap-open', 'stats-enable', 'stats-clear', 'notice-recap'],
  groups: ['groups-share', 'groups-wipe'],
  app: ['language', 'theme', 'app-update', 'notice-updates', 'android-app'],
  help: ['help-center', 'replay-intro', 'tips-reset', 'about'],
};

describe('settings registry', () => {
  it('has unique ids and anchors for every item', () => {
    const all = SETTINGS_ITEMS.map((item) => item.id);
    expect(new Set(all).size).toBe(all.length);
    for (const item of SETTINGS_ITEMS) expect(item.anchor, item.id).toBeTruthy();
  });

  it('only uses existing texts, without placeholders', () => {
    const keys: MessageKey[] = [
      ...SETTINGS_ITEMS.flatMap((item) => [item.labelKey, item.hintKey]),
      ...SETTINGS_SECTIONS.flatMap((s) => [SECTION_INFO[s].titleKey, SECTION_INFO[s].hintKey]),
    ];
    for (const key of keys) {
      expect(en[key], key).toBeTruthy();
      expect(en[key], key).not.toContain('{');
    }
  });

  it('places every setting in its section', () => {
    expect(SETTINGS_SECTIONS).toEqual(Object.keys(EVERY_SETTING));
    for (const section of SETTINGS_SECTIONS) {
      const found = SETTINGS_ITEMS.filter((item) => item.section === section).map((i) => i.id);
      expect(found, section).toEqual(EVERY_SETTING[section]);
    }
  });

  it('recognises only its own sections', () => {
    expect(isSettingsSection('library')).toBe(true);
    expect(isSettingsSection('nope')).toBe(false);
    expect(isSettingsSection('toString')).toBe(false);
  });

  it('shows Android settings only in the app', () => {
    expect(ids()).not.toContain('similar-own');
    expect(ids()).not.toContain('taste');
    expect(ids()).toContain('persistent');
    expect(ids()).toContain('android-app');
    expect(ids()).not.toContain('notice-updates');
    expect(ids()).toContain('notice-recap');
    const native = ids({ native: true, learning: true, mixes: true });
    expect(native).toEqual(
      expect.arrayContaining([
        'similar-own',
        'taste',
        'taste-clear',
        'mixes',
        'mixes-data',
        'app-update',
        'notice-updates',
      ]),
    );
    expect(native).not.toContain('persistent');
    expect(native).not.toContain('android-app');
    expect(ids({ native: true })).not.toContain('taste-clear');
    expect(ids({ native: true })).not.toContain('mixes-data');
  });

  it('shows storage settings only where they apply', () => {
    expect(ids()).not.toContain('sessions');
    expect(ids()).not.toContain('unpair');
    expect(ids()).not.toContain('drive-disconnect');
    expect(ids()).not.toContain('copy-progress');
    expect(ids({ home: 'cloudflare' })).toEqual(
      expect.arrayContaining(['sessions', 'server-update', 'unpair']),
    );
    expect(ids({ hasCloudflare: true })).toContain('unpair');
    expect(ids({ home: 'drive' })).toContain('drive-disconnect');
    expect(ids({ driveConnected: true })).toContain('drive-disconnect');
    expect(ids({ copyJob: true })).toContain('copy-progress');
  });

  it('leaves Groups out without a hub', () => {
    expect(visibleSections(base)).toEqual([...SETTINGS_SECTIONS]);
    expect(visibleSections({ ...base, hub: false })).not.toContain('groups');
    expect(ids({ hub: false })).not.toContain('groups-share');
  });
});

describe('searchSettings', () => {
  const tr = (key: MessageKey) => translate('es', key);
  const search = (query: string) => searchSettings(query, visibleItems(base), tr).map((i) => i.id);

  it('ignores accents and capitals', () => {
    const found = search('canción');
    expect(found.length).toBeGreaterThan(0);
    expect(search('cancion')).toEqual(found);
    expect(search('CANCION')).toEqual(found);
  });

  it('looks in the label and in the hint, labels first', () => {
    const label = tr('settings.dataSaver');
    expect(search(label)[0]).toBe('data-saver');
    expect(search('LRCLIB')).toEqual(['lyrics']);
  });

  it('needs every word', () => {
    expect(search('LRCLIB xyzxyz')).toEqual([]);
  });

  it('finds nothing with an empty query', () => {
    expect(search('   ')).toEqual([]);
  });

  it('does not return hidden settings', () => {
    expect(search(tr('sessions.title'))).not.toContain('sessions');
  });
});
