import { beforeEach, describe, expect, it, vi } from 'vitest';

const configure = vi.hoisted(() => vi.fn());
vi.mock('../src/native/platform', async (original) => ({
  ...(await original<object>()),
  isNative: true,
}));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));
vi.mock('../src/stores/player', () => ({ usePlayer: { subscribe: () => () => {} } }));
vi.mock('../src/native/notices', () => ({
  configureNotices: configure,
  noticesGranted: vi.fn(async () => true),
  requestNotices: vi.fn(async () => true),
  markNoticeSeen: vi.fn(async () => {}),
  takeNoticeTarget: vi.fn(async () => null),
  onNoticeOpen: vi.fn(async () => () => {}),
}));

import { t } from '../src/i18n';
import { noticePath } from '../src/notices/launch';
import { buildNoticesConfig, startNoticesSync } from '../src/notices/sync';
import { useNotices } from '../src/stores/notices';
import { useStats } from '../src/stores/stats';

const lastConfig = () => configure.mock.calls.at(-1)?.[0];

beforeEach(() => {
  configure.mockClear();
  vi.stubGlobal('document', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
  useStats.setState({ consent: 'on', loadPlayMonths: async () => ['2026-12'] });
  useNotices.setState({ updates: true, recaps: true, playMonths: null });
});

describe('buildNoticesConfig', () => {
  const base = { updates: true, recaps: true, consent: 'on' as const, playMonths: [] };

  it('notifies about the Recap only when it is visible and wanted', () => {
    expect(buildNoticesConfig(base).recaps).toBe(true);
    expect(buildNoticesConfig({ ...base, consent: 'off' }).recaps).toBe(false);
    expect(buildNoticesConfig({ ...base, recaps: false }).recaps).toBe(false);
  });

  it('sends the last 13 months and the texts, keeping the version placeholder', () => {
    const months = Array.from({ length: 15 }, (_, i) => `m${i}`);
    const config = buildNoticesConfig({ ...base, playMonths: months });
    expect(config.playMonths).toEqual(months.slice(2));
    expect(config.texts.updateTitle).toBe(t('notices.native.updateTitle'));
    expect(config.texts.updateTitle).toContain('{version}');
  });
});

describe('startNoticesSync', () => {
  it('configures at start and at once when the Recap is switched off', async () => {
    const stop = startNoticesSync();
    await vi.waitFor(() => expect(lastConfig()?.playMonths).toEqual(['2026-12']));
    expect(lastConfig().recaps).toBe(true);
    useStats.setState({ consent: 'off' });
    expect(lastConfig().recaps).toBe(false);
    stop();
  });

  it('follows the switches and stops when asked', async () => {
    const stop = startNoticesSync();
    await vi.waitFor(() => expect(configure).toHaveBeenCalled());
    useNotices.getState().setUpdates(false);
    expect(lastConfig().updates).toBe(false);
    stop();
    configure.mockClear();
    useNotices.getState().setUpdates(true);
    expect(configure).not.toHaveBeenCalled();
  });
});

describe('noticePath', () => {
  const january = new Date(2027, 0, 1, 10).getTime();

  it('takes each notification to its screen', () => {
    expect(noticePath('update', january)).toBe('/settings');
    expect(noticePath('recap-month', january)).toBe('/recap?month=2026-12');
    expect(noticePath('recap-year', january)).toBe('/recap/2026');
  });
});
