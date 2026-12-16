import { afterEach, describe, expect, it, vi } from 'vitest';
import { sanitizeTelemetryExtra, type TelemetryDevice } from '@aske/shared/telemetryExtra';
import { describeDevice, readDevice } from '../src/telemetry/device';

const UA = {
  webview:
    'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A.240205.004; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36',
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  chromeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  firefoxLinux: 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
  safariMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  safariIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.2903.70',
  samsung:
    'Mozilla/5.0 (Linux; Android 13; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36',
  chromeos:
    'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};

const device = (
  os: TelemetryDevice['os'],
  osVersion: string,
  model: string,
  browser: TelemetryDevice['browser'],
  browserVersion: string,
) => ({ os, osVersion, model, browser, browserVersion });

describe('describeDevice', () => {
  it.each([
    ['webview', device('android', '14', 'Pixel 7', 'webview', '131')],
    ['chromeAndroid', device('android', '', '', 'chrome', '131')],
    ['chromeWindows', device('windows', '10', '', 'chrome', '131')],
    ['firefoxLinux', device('linux', '', '', 'firefox', '133')],
    ['safariMac', device('macos', '10.15.7', '', 'safari', '18')],
    ['safariIos', device('ios', '18.1.1', '', 'safari', '18')],
    ['edge', device('windows', '10', '', 'edge', '131')],
    ['samsung', device('android', '13', 'SM-S911B', 'samsung', '27')],
    ['chromeos', device('chromeos', '', '', 'chrome', '131')],
  ] as const)('reads %s', (name, expected) => {
    expect(describeDevice(UA[name])).toEqual(expected);
  });

  it('prefers the client hints', () => {
    const hints = { platform: 'Android', platformVersion: '15.0.0', model: 'Pixel 9' };
    expect(describeDevice(UA.chromeAndroid, hints)).toMatchObject({
      osVersion: '15.0.0',
      model: 'Pixel 9',
    });
  });

  it('tells Windows 11 from 10 by the platform version', () => {
    const at = (platformVersion: string) =>
      describeDevice(UA.chromeWindows, { platform: 'Windows', platformVersion }).osVersion;
    expect(at('15.0.0')).toBe('11');
    expect(at('10.0.0')).toBe('10');
  });

  it.each([
    '',
    'garbage',
    'Mozilla/5.0 (Linux; Android 14; ' + 'x'.repeat(80) + ')',
    'Mozilla/5.0 (Linux; Android 99999; Teléfono ñ; wv) Chrome/123456.0',
  ])('always returns values the sanitizer keeps untouched: %s', (ua) => {
    const result = describeDevice(ua, { model: '<script>', platformVersion: 'abc' });
    const profile = { tracks: 0, playlists: 0, homes: ['device'], language: 'es', groups: 0 };
    const extra = { profile: { ...profile, device: result }, habits: [], errors: [] };
    expect(sanitizeTelemetryExtra(extra, Date.now())?.profile.device).toEqual(result);
  });
});

describe('readDevice', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('uses the high entropy hints when available', async () => {
    vi.stubGlobal('navigator', {
      userAgent: UA.chromeAndroid,
      userAgentData: {
        platform: 'Android',
        getHighEntropyValues: async () => ({ platformVersion: '14.0.0', model: 'Pixel 8' }),
      },
    });
    await expect(readDevice()).resolves.toMatchObject({ osVersion: '14.0.0', model: 'Pixel 8' });
  });

  it('falls back to the user agent when the hints fail', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('navigator', {
      userAgent: UA.firefoxLinux,
      userAgentData: { getHighEntropyValues: () => Promise.reject(new Error('denied')) },
    });
    await expect(readDevice()).resolves.toMatchObject({ os: 'linux', browser: 'firefox' });
  });
});
