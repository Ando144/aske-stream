import { describe, expect, it } from 'vitest';
import { deviceFromUserAgent } from '../src/lib/deviceInfo';

const WEBKIT = 'AppleWebKit/537.36 (KHTML, like Gecko)';
const chrome = (system: string, extra = '') =>
  `Mozilla/5.0 (${system}) ${WEBKIT} Chrome/131.0.0.0 Safari/537.36${extra}`;

describe('Android app', () => {
  it('reads the model from a WebView', () => {
    const ua = `Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A.240405.002; wv) ${WEBKIT} Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36`;
    expect(deviceFromUserAgent(ua)).toEqual({ kind: 'app', os: 'Android', label: 'Pixel 8' });
  });

  it('reads the model from Dalvik, also with parentheses and no Build', () => {
    expect(
      deviceFromUserAgent('Dalvik/2.1.0 (Linux; U; Android 13; moto g(7) power Build/QPO)'),
    ).toEqual({ kind: 'app', os: 'Android', label: 'moto g(7) power' });
    expect(deviceFromUserAgent('Dalvik/2.1.0 (Linux; U; Android 13; SM-A536B)').label).toBe(
      'SM-A536B',
    );
  });

  it('leaves the model empty when the user agent hides it', () => {
    for (const system of ['Linux; Android 10; K; wv', 'Linux; Android 14; wv']) {
      expect(deviceFromUserAgent(chrome(system))).toEqual({
        kind: 'app',
        os: 'Android',
        label: '',
      });
    }
  });

  it('drops control characters and keeps at most 60 characters', () => {
    const ua = `Dalvik/2.1.0 (Linux; U; Android 13; A\u0007\u202e${'b'.repeat(100)} Build/X)`;
    expect(deviceFromUserAgent(ua).label).toBe(`A${'b'.repeat(59)}`);
  });
});

describe('browsers', () => {
  const cases: [string, string, string][] = [
    [chrome('Windows NT 10.0; Win64; x64'), 'Windows', 'Chrome'],
    [chrome('Windows NT 10.0; Win64; x64', ' Edg/131.0.0.0'), 'Windows', 'Edge'],
    [chrome('X11; Linux x86_64', ' OPR/115.0.0.0'), 'Linux', 'Opera'],
    [chrome('Linux; Android 10; K', ' SamsungBrowser/26.0'), 'Android', 'Samsung Internet'],
    [chrome('X11; CrOS x86_64 14541.0.0'), 'ChromeOS', 'Chrome'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0', 'Linux', 'Firefox'],
    [
      `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${WEBKIT} Version/18.0 Safari/605.1.15`,
      'macOS',
      'Safari',
    ],
    [
      `Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) ${WEBKIT} Version/18.0 Mobile/15E148 Safari/604.1`,
      'iPhone',
      'Safari',
    ],
    [
      `Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) ${WEBKIT} CriOS/131.0 Mobile/15E148 Safari/604.1`,
      'iPad',
      'Chrome',
    ],
  ];

  it.each(cases)('%s', (ua, os, label) => {
    expect(deviceFromUserAgent(ua)).toEqual({ kind: 'browser', os, label });
  });

  it('leaves the unknown empty', () => {
    const unknown = { kind: 'browser', os: '', label: '' };
    expect(deviceFromUserAgent(undefined)).toEqual(unknown);
    expect(deviceFromUserAgent('curl/8.5.0')).toEqual(unknown);
  });
});
