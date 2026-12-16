import type { TelemetryBrowser, TelemetryDevice, TelemetryOs } from '@aske/shared/telemetryExtra';

interface DeviceHints {
  platform?: string;
  platformVersion?: string;
  model?: string;
}

const OS_VERSION_RE = /^\d{1,3}(\.\d{1,3}){0,2}$/;
const MODEL_RE = /^[A-Za-z0-9 ._()+-]{1,40}$/;
const BROWSER_VERSION_RE = /^\d{1,4}$/;
/** Windows 11 reports itself as NT 10; only the hinted platform version (13+) tells them apart. */
const WINDOWS_11_MIN_PLATFORM = 13;
const WINDOWS_NT_NAMES: Record<string, string> = { '10.0': '10', '6.3': '8.1', '6.1': '7' };

// Order matters: most browsers also claim to be Chrome or Safari.
const BROWSERS: readonly [TelemetryBrowser, RegExp][] = [
  ['webview', /; wv\).*?Chrome\/(\d+)/],
  ['samsung', /SamsungBrowser\/(\d+)/],
  ['edge', /Edg(?:e|A|iOS)?\/(\d+)/],
  ['other', /OPR\/(\d+)/],
  ['firefox', /(?:Firefox|FxiOS)\/(\d+)/],
  ['chrome', /(?:Chrome|CriOS)\/(\d+)/],
  ['safari', /Version\/(\d+).*Safari\//],
];

function osOf(ua: string): TelemetryOs {
  if (/Android/.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios';
  if (/CrOS/.test(ua)) return 'chromeos';
  if (/Windows/.test(ua)) return 'windows';
  if (/Macintosh/.test(ua)) return 'macos';
  return /Linux/.test(ua) ? 'linux' : 'other';
}

function uaModel(ua: string): string {
  const raw = /Android [\d.]+; ([^;)]+)/.exec(ua)?.[1]?.replace(/ Build\/.*$/, '') ?? '';
  return ['K', 'Mobile', 'Tablet', 'wv'].includes(raw) || raw.startsWith('rv:') ? '' : raw;
}

function uaOsVersion(ua: string, os: TelemetryOs): string {
  // Chrome's reduced user agent always says "Android 10; K", whatever the phone runs.
  if (os === 'android') return /Android 10; K\)/.test(ua) ? '' : match(ua, /Android ([\d.]+)/);
  if (os === 'ios') return match(ua, /OS ([\d_]+) like Mac/).replaceAll('_', '.');
  if (os === 'macos') return match(ua, /Mac OS X ([\d_.]+)/).replaceAll('_', '.');
  if (os === 'windows') return WINDOWS_NT_NAMES[match(ua, /Windows NT ([\d.]+)/)] ?? '';
  return '';
}

const match = (ua: string, re: RegExp): string => re.exec(ua)?.[1] ?? '';
const valid = (value: string, re: RegExp): string => (re.test(value) ? value : '');

function hintedOsVersion(os: TelemetryOs, platformVersion: string): string {
  const version = valid(platformVersion, OS_VERSION_RE);
  if (os !== 'windows' || !version) return version;
  const major = Number.parseInt(version, 10);
  if (major >= WINDOWS_11_MIN_PLATFORM) return '11';
  return major > 0 ? '10' : '';
}

export function describeDevice(ua: string, hints: DeviceHints = {}): TelemetryDevice {
  const os = osOf(ua);
  const found = BROWSERS.find(([, re]) => re.test(ua));
  const model = os === 'android' ? hints.model || uaModel(ua) : '';
  const hinted = hints.platformVersion ? hintedOsVersion(os, hints.platformVersion) : '';
  return {
    os,
    osVersion: hinted || valid(uaOsVersion(ua, os), OS_VERSION_RE),
    model: valid(model, MODEL_RE),
    browser: found?.[0] ?? 'other',
    browserVersion: found ? valid(match(ua, found[1]), BROWSER_VERSION_RE) : '',
  };
}

interface UserAgentData {
  platform?: string;
  getHighEntropyValues?(keys: string[]): Promise<DeviceHints>;
}

export async function readDevice(): Promise<TelemetryDevice> {
  if (typeof navigator === 'undefined') return describeDevice('');
  const ua = navigator.userAgent ?? '';
  const data = (navigator as Navigator & { userAgentData?: UserAgentData }).userAgentData;
  if (!data?.getHighEntropyValues) return describeDevice(ua);
  try {
    const hints = await data.getHighEntropyValues(['platformVersion', 'model']);
    return describeDevice(ua, { ...hints, platform: data.platform });
  } catch (err) {
    console.warn('Could not read the device hints', err);
    return describeDevice(ua);
  }
}
