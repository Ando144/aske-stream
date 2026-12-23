/** What a device is, in neutral parts that the app translates. */
export interface DeviceInfo {
  kind: 'app' | 'browser';
  os: string;
  label: string;
}

const PART_MAX = 60;

/** Order matters: most browsers also claim to be Chrome or Safari. */
const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\/|OPiOS\/|Opera/, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\/|Chromium\//, 'Chrome'],
  [/(Macintosh|iPhone|iPad|iPod).*Safari\//, 'Safari'],
];

/** Order matters: iOS claims "like Mac OS X" and Android claims Linux. */
const SYSTEMS: [RegExp, string][] = [
  [/iPad/, 'iPad'],
  [/iPhone|iPod/, 'iPhone'],
  [/Android/, 'Android'],
  [/CrOS/, 'ChromeOS'],
  [/Windows/, 'Windows'],
  [/Macintosh|Mac OS X/, 'macOS'],
  [/Linux/, 'Linux'],
];

/** `Android 14; [locale;] <model> [Build/…]`; the model itself may contain parentheses. */
const ANDROID_MODEL =
  /Android[^;)]*;\s*(?:[a-z]{2}[-_][A-Za-z]{2};\s*)?(.*?)(?=\s+Build\/|;|\)\s*AppleWebKit|\)$)/;

const firstMatch = (table: [RegExp, string][], ua: string) =>
  table.find(([pattern]) => pattern.test(ua))?.[1] ?? '';

const clean = (text: string) =>
  text
    .replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, '')
    .trim()
    .slice(0, PART_MAX);

function androidModel(ua: string): string {
  const model = clean(ANDROID_MODEL.exec(ua)?.[1] ?? '');
  // "K" is the fixed placeholder of Chrome's reduced user agent.
  return model === 'K' || model === 'wv' ? '' : model;
}

export function deviceFromUserAgent(ua: string | undefined): DeviceInfo {
  const text = ua ?? '';
  const os = firstMatch(SYSTEMS, text);
  const isApp = /^Dalvik\//.test(text) || (os === 'Android' && /;\s*wv\b/.test(text));
  if (isApp) return { kind: 'app', os: 'Android', label: androidModel(text) };
  return { kind: 'browser', os, label: firstMatch(BROWSERS, text) };
}
