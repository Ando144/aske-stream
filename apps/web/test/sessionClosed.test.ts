import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/offline/db', () => ({ getDb: vi.fn(), kvGet: vi.fn() }));
vi.mock('../src/storage/drive/auth', () => ({
  driveAvailable: vi.fn(),
  getDriveToken: vi.fn(),
  signOutDrive: vi.fn(),
}));
vi.mock('../src/storage/drive/home', () => ({
  driveHome: {},
  driveQuota: vi.fn(),
  flushDrive: vi.fn(async () => undefined),
  resetDriveState: vi.fn(),
}));
const remote = vi.hoisted(() => ({ status: vi.fn() }));
vi.mock('../src/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/api/client')>();
  return { ...actual, configureApi: vi.fn(), apiFor: vi.fn(() => remote) };
});
vi.mock('../src/offline/cloudflareWipe', () => ({ wipeCloudflareCopy: vi.fn() }));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));

import { ApiError, configureApi, notifySessionRevoked } from '../src/api/client';
import { t } from '../src/i18n';
import { wipeCloudflareCopy } from '../src/offline/cloudflareWipe';
import { startSessionWatch } from '../src/stores/sessionClosed';
import { useSetup, type SetupConfig } from '../src/stores/setup';
import { toast } from '../src/stores/ui';

const saved = new Map<string, string>();
const written: string[] = [];
const read = (key: string) => JSON.parse(saved.get(`aske:${key}`) ?? 'null') as unknown;
const store = (key: string, value: unknown) => saved.set(`aske:${key}`, JSON.stringify(value));
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const CONN = { baseUrl: 'https://x.example', token: 'old' };
const REVOKED = { paired: false, reason: 'session_revoked' };
const KEPT = ['aske.uploadCancels.v1', 'downloads-v1', 'copy-job'];
let stop: (() => void) | undefined;

function start(config: SetupConfig = { home: 'cloudflare', cloudflare: CONN }) {
  const connection = config.cloudflare ?? CONN;
  store('setup', config);
  store('cloudflare-connection', connection);
  useSetup.setState({
    config,
    savedCloudflare: connection,
    status: 'ready',
    closedSession: null,
    changing: false,
  });
  stop = startSessionWatch();
}

async function revoke(conn = CONN) {
  notifySessionRevoked(conn);
  await settle();
}

beforeEach(() => {
  stop?.();
  vi.clearAllMocks();
  saved.clear();
  written.length = 0;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => {
      written.push(k);
      saved.set(k, v);
    },
  });
  remote.status.mockResolvedValue(REVOKED);
  vi.mocked(wipeCloudflareCopy).mockResolvedValue(undefined);
});

describe('confirmation before deleting', () => {
  it.each([
    ['network down', new ApiError(0, 'network_error', 'x')],
    ['503', new ApiError(503, 'sessions_unavailable', 'x')],
    ['generic 401', new ApiError(401, 'unauthorized', 'x')],
  ])('deletes nothing with %s', async (_name, error) => {
    remote.status.mockRejectedValue(error);
    start();
    await revoke();
    expect(wipeCloudflareCopy).not.toHaveBeenCalled();
    expect(useSetup.getState().status).toBe('ready');
    expect(useSetup.getState().closedSession).toBeNull();
  });

  it('deletes nothing when the server still knows the device', async () => {
    remote.status.mockResolvedValue({ paired: true });
    start();
    await revoke();
    expect(wipeCloudflareCopy).not.toHaveBeenCalled();
    expect(useSetup.getState().status).toBe('ready');
  });

  it('asks to pair without deleting when no reason is given', async () => {
    remote.status.mockResolvedValue({ paired: false });
    start();
    await revoke();
    expect(wipeCloudflareCopy).not.toHaveBeenCalled();
    expect(useSetup.getState().status).toBe('pair');
  });

  it('gives up when the server does not answer in time', async () => {
    vi.useFakeTimers();
    remote.status.mockReturnValue(new Promise(() => undefined));
    start();
    notifySessionRevoked(CONN);
    await vi.advanceTimersByTimeAsync(10_000);
    vi.useRealTimers();
    expect(wipeCloudflareCopy).not.toHaveBeenCalled();
  });

  it('ignores a notice from a connection that is not in use or saved', async () => {
    start({ home: 'cloudflare', cloudflare: { ...CONN, token: 'new' } });
    await revoke();
    expect(remote.status).not.toHaveBeenCalled();
    expect(wipeCloudflareCopy).not.toHaveBeenCalled();
  });

  it.each([
    ['cross origin', { ...CONN, token: 'new' }],
    ['same origin', { baseUrl: '', token: null }],
  ])('deletes nothing when paired again while confirming (%s)', async (_name, again) => {
    const before = again.token ? CONN : { ...again };
    let answer: (value: unknown) => void = () => undefined;
    remote.status.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    start({ home: 'cloudflare', cloudflare: before });
    notifySessionRevoked(before);
    useSetup.setState({
      config: { home: 'cloudflare', cloudflare: again },
      savedCloudflare: again,
    });
    answer(REVOKED);
    await settle();
    expect(wipeCloudflareCopy).not.toHaveBeenCalled();
  });
});

describe('a confirmed closed session', () => {
  it('asks to pair again, drops the dead token and deletes the copy', async () => {
    start();
    await revoke({ baseUrl: 'https://x.example/', token: 'old' });
    const state = useSetup.getState();
    const bare = { baseUrl: CONN.baseUrl, token: null };
    expect(state.status).toBe('pair');
    expect(state.config).toEqual({ home: 'cloudflare', cloudflare: bare });
    expect(state.savedCloudflare).toBeNull();
    expect(read('cloudflare-connection')).toBeNull();
    expect(read('setup')).toEqual({ home: 'cloudflare', cloudflare: bare });
    expect(configureApi).toHaveBeenLastCalledWith(CONN.baseUrl, null);
    expect(wipeCloudflareCopy).toHaveBeenCalledWith(true);
    expect(state.closedSession).toBe('wiped');
    expect(read('session-closed')).toBe('wiped');
    expect(toast).not.toHaveBeenCalled();
    expect(written.filter((k) => KEPT.some((name) => k.includes(name)))).toEqual([]);
  });

  it('handles one notice at a time', async () => {
    start();
    notifySessionRevoked(CONN);
    await revoke();
    expect(remote.status).toHaveBeenCalledTimes(1);
    expect(wipeCloudflareCopy).toHaveBeenCalledTimes(1);
  });

  it.each(['device', 'drive'] as const)('keeps using %s', async (home) => {
    start({ home });
    await revoke();
    const state = useSetup.getState();
    expect(wipeCloudflareCopy).toHaveBeenCalledWith(false);
    expect(state.status).toBe('ready');
    expect(state.config).toEqual({ home });
    expect(state.savedCloudflare).toBeNull();
    expect(state.closedSession).toBeNull();
    expect(read('session-closed')).toBeNull();
    expect(toast).toHaveBeenCalledWith(t('sessionClosed.toast'));
  });

  it('stays pending when deleting fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(wipeCloudflareCopy).mockRejectedValue(new Error('disk'));
    start({ home: 'device' });
    await revoke();
    expect(useSetup.getState().closedSession).toBe('pending');
    expect(read('session-closed')).toBe('pending');
    expect(toast).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it('does not bring the mark back after pairing again mid-delete', async () => {
    vi.mocked(wipeCloudflareCopy).mockImplementation(async () => {
      useSetup.setState({ closedSession: null });
    });
    start();
    await revoke();
    expect(useSetup.getState().closedSession).toBeNull();
  });
});

describe('an interrupted delete', () => {
  it.each([
    ['cloudflare', true, 'wiped'],
    ['drive', false, null],
  ] as const)('finishes on the next start offline (%s)', async (home, inUse, mark) => {
    remote.status.mockRejectedValue(new ApiError(0, 'network_error', 'x'));
    store('setup', { home });
    store('session-closed', 'pending');
    useSetup.setState({ config: null, closedSession: null });
    stop = startSessionWatch();
    await settle();
    expect(remote.status).not.toHaveBeenCalled();
    expect(wipeCloudflareCopy).toHaveBeenCalledWith(inUse);
    expect(read('session-closed')).toBe(mark);
  });
});
