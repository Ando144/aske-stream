import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
vi.mock('../src/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/api/client')>();
  return {
    ...actual,
    configureApi: vi.fn(),
    notifySessionRevoked: vi.fn(),
    api: { status: vi.fn(), health: vi.fn(async () => ({ ok: true })), pair: vi.fn() },
  };
});

import { ApiError, api, notifySessionRevoked } from '../src/api/client';
import { BOOT_GRACE_MS } from '../src/lib/boot';
import { kvGet } from '../src/offline/db';
import { useSetup } from '../src/stores/setup';

const saved = new Map<string, string>();
const read = (key: string) => JSON.parse(saved.get(`aske:${key}`) ?? 'null') as unknown;
const store = (key: string, value: unknown) => saved.set(`aske:${key}`, JSON.stringify(value));

const CONN = { baseUrl: 'https://x.example', token: 'tok' };
const REVOKED = { paired: false, reason: 'session_revoked' as const };

beforeEach(() => {
  vi.clearAllMocks();
  saved.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => saved.set(k, v),
  });
  useSetup.setState({
    status: 'loading',
    config: null,
    savedCloudflare: null,
    closedSession: null,
    changing: false,
    sameOriginApi: false,
  });
});

describe('init with a closed session', () => {
  it.each(['pending', 'wiped'] as const)('goes to pair without network (%s)', async (mark) => {
    const bare = { ...CONN, token: null };
    store('setup', { home: 'cloudflare', cloudflare: bare });
    store('session-closed', mark);
    await useSetup.getState().init();
    const state = useSetup.getState();
    expect(state.status).toBe('pair');
    expect(state.closedSession).toBe(mark);
    expect(state.savedCloudflare).toBeNull();
    expect(api.status).not.toHaveBeenCalled();
  });

  it('reports a session the server says is closed', async () => {
    store('setup', { home: 'cloudflare', cloudflare: CONN });
    vi.mocked(api.status).mockResolvedValue(REVOKED);
    await useSetup.getState().init();
    expect(notifySessionRevoked).toHaveBeenCalledWith(CONN);
    expect(useSetup.getState().status).toBe('pair');
  });

  it.each([500, 503])('opens with what is saved on a %i', async (status) => {
    store('setup', { home: 'cloudflare', cloudflare: CONN });
    vi.mocked(api.status).mockRejectedValue(new ApiError(status, 'sessions_unavailable', 'x'));
    await useSetup.getState().init();
    expect(useSetup.getState().status).toBe('ready');
    expect(notifySessionRevoked).not.toHaveBeenCalled();
  });

  it('still asks to pair on a 401', async () => {
    store('setup', { home: 'cloudflare', cloudflare: CONN });
    vi.mocked(api.status).mockRejectedValue(new ApiError(401, 'unauthorized', 'x'));
    await useSetup.getState().init();
    expect(useSetup.getState().status).toBe('pair');
  });
});

describe('init with a slow Cloudflare', () => {
  let answer!: (value: { paired: boolean }) => void;
  let refuse!: (err: Error) => void;

  beforeEach(() => {
    vi.useFakeTimers();
    store('setup', { home: 'cloudflare', cloudflare: CONN });
    vi.mocked(kvGet).mockResolvedValue({ library: {} });
    vi.mocked(api.status).mockReturnValue(
      new Promise((resolve, reject) => {
        answer = resolve;
        refuse = reject;
      }),
    );
  });
  afterEach(() => vi.useRealTimers());

  const status = () => useSetup.getState().status;

  it('opens the saved library after a moment and stays when the session is fine', async () => {
    const done = useSetup.getState().init();
    await vi.advanceTimersByTimeAsync(BOOT_GRACE_MS - 1);
    expect(status()).toBe('loading');
    await vi.advanceTimersByTimeAsync(1);
    expect(status()).toBe('ready');
    answer({ paired: true });
    await done;
    expect(status()).toBe('ready');
  });

  it('keeps waiting when there is no saved library to show', async () => {
    vi.mocked(kvGet).mockResolvedValue(undefined);
    const done = useSetup.getState().init();
    await vi.advanceTimersByTimeAsync(BOOT_GRACE_MS * 2);
    expect(status()).toBe('loading');
    answer({ paired: true });
    await done;
    expect(status()).toBe('ready');
  });

  it.each([
    ['says it is not paired', () => answer({ paired: false })],
    ['refuses it', () => refuse(new ApiError(401, 'unauthorized', 'x'))],
  ])('asks to pair when the server %s later', async (_name, reply) => {
    const done = useSetup.getState().init();
    await vi.advanceTimersByTimeAsync(BOOT_GRACE_MS);
    reply();
    await done;
    expect(status()).toBe('pair');
  });

  it('ignores a late refusal once another storage is in use', async () => {
    const done = useSetup.getState().init();
    await vi.advanceTimersByTimeAsync(BOOT_GRACE_MS);
    useSetup.getState().chooseDevice();
    answer({ paired: false });
    await done;
    expect(useSetup.getState()).toMatchObject({ status: 'ready', config: { home: 'device' } });
  });
});

describe('chooseCloudflare', () => {
  it('reports a closed saved connection and asks to pair', async () => {
    useSetup.setState({ config: { home: 'device' }, savedCloudflare: CONN, status: 'choose' });
    vi.mocked(api.status).mockResolvedValue(REVOKED);
    await useSetup.getState().chooseCloudflare();
    expect(notifySessionRevoked).toHaveBeenCalledWith(CONN);
    expect(useSetup.getState().status).toBe('pair');
  });

  it.each([0, 500, 503])('uses the saved connection on a %i', async (status) => {
    useSetup.setState({ config: { home: 'device' }, savedCloudflare: CONN, status: 'choose' });
    vi.mocked(api.status).mockRejectedValue(new ApiError(status, 'sessions_unavailable', 'x'));
    await useSetup.getState().chooseCloudflare();
    expect(useSetup.getState()).toMatchObject({ status: 'ready', config: { home: 'cloudflare' } });
  });
});

describe('the closed mark', () => {
  it.each(['pending', 'wiped'] as const)('is cleared by pairing again (%s)', async (mark) => {
    store('session-closed', mark);
    useSetup.setState({ closedSession: mark });
    vi.mocked(api.pair).mockResolvedValue({ paired: true, token: 'new' });
    await useSetup.getState().connectCloudflare('key', CONN.baseUrl);
    expect(useSetup.getState().closedSession).toBeNull();
    expect(read('session-closed')).toBeNull();
  });

  it.each([
    ['pending', 'pending'],
    ['wiped', null],
  ] as const)('after choosing another storage, %s becomes %s', (mark, expected) => {
    store('session-closed', mark);
    useSetup.setState({ closedSession: mark });
    useSetup.getState().chooseDevice();
    expect(useSetup.getState().closedSession).toBe(expected);
    expect(read('session-closed')).toBe(expected);
  });

  it('keeps asking to pair after leaving the Cloudflare assistant', () => {
    useSetup.setState({
      config: { home: 'cloudflare', cloudflare: CONN },
      closedSession: 'wiped',
      status: 'cloudflareSetup',
    });
    useSetup.getState().closeCloudflareSetup();
    expect(useSetup.getState().status).toBe('pair');
  });
});
