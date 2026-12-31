import type { MessageKey } from '../i18n';
import type { HomeKind } from '../storage/types';

export const SETTINGS_SECTIONS = ['music', 'library', 'recap', 'groups', 'app', 'help'] as const;

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

export const SECTION_INFO: Record<SettingsSection, { titleKey: MessageKey; hintKey: MessageKey }> =
  {
    music: { titleKey: 'settingsMenu.music', hintKey: 'settingsMenu.musicHint' },
    library: { titleKey: 'settingsMenu.library', hintKey: 'settingsMenu.libraryHint' },
    recap: { titleKey: 'settingsMenu.recap', hintKey: 'settingsMenu.recapHint' },
    groups: { titleKey: 'groups.settings.section', hintKey: 'settingsMenu.groupsHint' },
    app: { titleKey: 'settings.app', hintKey: 'settingsMenu.appHint' },
    help: { titleKey: 'help.title', hintKey: 'settingsMenu.helpHint' },
  };

/** What decides which settings are on screen right now. */
export interface SettingsContext {
  native: boolean;
  home: HomeKind | undefined;
  hasCloudflare: boolean;
  driveConnected: boolean;
  hub: boolean;
  learning: boolean;
  mixes: boolean;
  copyJob: boolean;
}

export interface SettingsItem {
  id: string;
  section: SettingsSection;
  labelKey: MessageKey;
  hintKey: MessageKey;
  /** Id of the element of the section page that holds this setting. */
  anchor: string;
  visible: (ctx: SettingsContext) => boolean;
}

const always = () => true;
const native = (ctx: SettingsContext) => ctx.native;
const web = (ctx: SettingsContext) => !ctx.native;
const cloudflare = (ctx: SettingsContext) => ctx.home === 'cloudflare';
const hub = (ctx: SettingsContext) => ctx.hub;

function item(
  section: SettingsSection,
  id: string,
  [labelKey, hintKey]: [MessageKey, MessageKey],
  { anchor = `setting-${id}`, visible = always }: Partial<SettingsItem> = {},
): SettingsItem {
  return { id, section, labelKey, hintKey, anchor, visible };
}

const MUSIC = [
  item('music', 'offline', ['settings.offline', 'settings.offlineHint']),
  item('music', 'reshuffle', ['settings.reshuffle', 'settings.reshuffleHint']),
  item('music', 'data-saver', ['settings.dataSaver', 'settings.dataSaverHint'], {
    anchor: 'data-saver',
  }),
  item('music', 'lyrics', ['lyrics.setting', 'lyrics.settingHint'], { anchor: 'lyrics-enabled' }),
  item('music', 'similar-own', ['settings.similarIncludeOwn', 'settings.similarIncludeOwnHint'], {
    anchor: 'similar-include-own',
    visible: native,
  }),
  item('music', 'crossfade', ['settings.crossfade', 'settings.crossfadeHint'], {
    anchor: 'crossfade-seconds',
  }),
  item('music', 'taste', ['taste.setting', 'taste.settingHint'], {
    anchor: 'taste-enable',
    visible: native,
  }),
  item('music', 'taste-clear', ['taste.clear', 'taste.clearHint'], {
    visible: (ctx) => ctx.native && ctx.learning,
  }),
  item('music', 'mixes', ['mixes.setting', 'mixes.settingHint'], {
    anchor: 'mixes-enable',
    visible: native,
  }),
  item('music', 'mixes-data', ['mixes.mobileData', 'mixes.mobileDataHint'], {
    anchor: 'mixes-mobile-data',
    visible: (ctx) => ctx.native && ctx.mixes,
  }),
];

const LIBRARY = [
  item('library', 'storage-space', ['storage.title', 'settingsMenu.spaceHint']),
  item('library', 'copy-progress', ['copy.title', 'settingsMenu.copyProgressHint'], {
    visible: (ctx) => ctx.copyJob,
  }),
  item('library', 'persistent', ['settings.persistent', 'settingsMenu.persistentHint'], {
    visible: web,
  }),
  item('library', 'storage-home', ['settings.storage', 'settingsMenu.storageHomeHint']),
  item('library', 'copy-other', ['copy.fromOther', 'settingsMenu.copyOtherHint']),
  item('library', 'drive-disconnect', ['settings.driveDisconnect', 'settingsMenu.driveHint'], {
    visible: (ctx) => ctx.home === 'drive' || ctx.driveConnected,
  }),
  item('library', 'unpair', ['settings.unpair', 'settingsMenu.unpairHint'], {
    visible: (ctx) => ctx.home === 'cloudflare' || ctx.hasCloudflare,
  }),
  item('library', 'sessions', ['sessions.title', 'sessions.intro'], { visible: cloudflare }),
  item('library', 'server-update', ['serverUpdate.title', 'settingsMenu.serverHint'], {
    visible: cloudflare,
  }),
  item('library', 'other-device', ['otherDevice.open', 'settingsMenu.otherDeviceHint']),
  item('library', 'backup', ['backup.title', 'backup.explain']),
];

const REST = [
  item('recap', 'recap-open', ['stats.settings.open', 'stats.settings.openHint'], {
    anchor: 'setting-stats',
  }),
  item('recap', 'stats-enable', ['stats.settings.enable', 'stats.settings.enableHint'], {
    anchor: 'stats-enable',
  }),
  item('recap', 'stats-clear', ['stats.settings.clear', 'stats.settings.clearHint'], {
    anchor: 'setting-stats',
  }),
  item('recap', 'notice-recap', ['notices.recapSwitch', 'notices.recapHintApp'], {
    anchor: 'notice-recap',
  }),
  item('groups', 'groups-share', ['groups.consent.label', 'groups.consent.hint'], {
    anchor: 'groups-consent',
    visible: hub,
  }),
  item('groups', 'groups-wipe', ['groups.wipe.title', 'groups.wipe.text'], { visible: hub }),
  item('app', 'language', ['settings.language', 'settingsMenu.languageHint'], { anchor: 'lang' }),
  item('app', 'theme', ['settings.theme', 'settings.themeHint']),
  item('app', 'app-update', ['settingsMenu.appUpdate', 'settingsMenu.appUpdateHint'], {
    visible: native,
  }),
  item('app', 'notice-updates', ['notices.updateSwitch', 'notices.updateSwitchHint'], {
    anchor: 'notice-updates',
    visible: native,
  }),
  item('app', 'android-app', ['android.title', 'android.text'], { visible: web }),
  item('help', 'help-center', ['settings.helpCenter', 'settings.helpCenterHint']),
  item('help', 'replay-intro', ['settings.replayIntro', 'settingsMenu.replayIntroHint']),
  item('help', 'tips-reset', ['settings.resetTips', 'settingsMenu.resetTipsHint']),
  item('help', 'about', ['settings.about', 'settings.aboutText']),
];

export const SETTINGS_ITEMS: SettingsItem[] = [...MUSIC, ...LIBRARY, ...REST];

export function isSettingsSection(value: string): value is SettingsSection {
  return (SETTINGS_SECTIONS as readonly string[]).includes(value);
}

export function visibleSections(ctx: SettingsContext): SettingsSection[] {
  return SETTINGS_SECTIONS.filter((section) => section !== 'groups' || ctx.hub);
}

export function visibleItems(ctx: SettingsContext): SettingsItem[] {
  return SETTINGS_ITEMS.filter((entry) => entry.visible(ctx));
}
