import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HubError } from '../src/hub/client';
import { readSpotifyFiles, readSpotifyLink } from '../src/spotify/source';

const mocks = vi.hoisted(() => ({
  native: false,
  fetchEmbed: vi.fn(),
  resolveShort: vi.fn(),
  hubPlaylist: vi.fn(),
  hubShort: vi.fn(),
}));

vi.mock('../src/native/platform', () => ({
  get isNative() {
    return mocks.native;
  },
}));
vi.mock('../src/native/spotify', () => ({
  fetchSpotifyEmbedHtml: mocks.fetchEmbed,
  resolveSpotifyShortLink: mocks.resolveShort,
}));
vi.mock('../src/hub/client', async (importActual) => ({
  ...(await importActual<typeof import('../src/hub/client')>()),
  fetchSpotifyPlaylistViaHub: mocks.hubPlaylist,
  resolveShortLinkViaHub: mocks.hubShort,
}));

const ID = '37i9dQZF1DXcBWIGoYBM5M';
const URL_ = `https://open.spotify.com/playlist/${ID}`;
const SHORT = 'https://spotify.link/AbCd1234';

const tracks = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ title: `Song ${i}`, artists: ['Band'], durationMs: 1 }));

function embedHtml(n: number): string {
  const trackList = Array.from({ length: n }, (_, i) => ({
    title: `Song ${i}`,
    subtitle: 'Band',
    duration: 1000,
  }));
  const data = {
    props: { pageProps: { state: { data: { entity: { name: 'Mix', trackList } } } } },
  };
  return `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(data)}</script>`;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  mocks.native = false;
});

describe('readSpotifyLink', () => {
  it('rejects text without a Spotify link', async () => {
    expect(await readSpotifyLink('hello')).toEqual({ ok: false, error: 'invalid_link' });
  });

  it('rejects an album as not_playlist', async () => {
    expect(await readSpotifyLink(`https://open.spotify.com/album/${ID}`)).toEqual({
      ok: false,
      error: 'not_playlist',
      what: 'album',
    });
  });

  it('reads through the Hub on the web', async () => {
    mocks.hubPlaylist.mockResolvedValue({
      playlist: { name: 'Mix', tracks: tracks(2) },
      maybeTruncated: false,
    });
    expect(await readSpotifyLink(URL_)).toEqual({
      ok: true,
      playlists: [
        { playlist: { name: 'Mix', sourceUrl: URL_, tracks: tracks(2) }, maybeTruncated: false },
      ],
    });
    expect(mocks.hubPlaylist).toHaveBeenCalledWith(ID);
    expect(mocks.fetchEmbed).not.toHaveBeenCalled();
  });

  it('reads the embed page on the phone', async () => {
    mocks.native = true;
    mocks.fetchEmbed.mockResolvedValue({ status: 200, html: embedHtml(100) });
    const res = await readSpotifyLink(URL_);
    expect(res).toMatchObject({
      ok: true,
      playlists: [{ maybeTruncated: true, playlist: { name: 'Mix', sourceUrl: URL_ } }],
    });
    expect(mocks.hubPlaylist).not.toHaveBeenCalled();
  });

  it('splits 2500 tracks into 3 playlists', async () => {
    mocks.hubPlaylist.mockResolvedValue({
      playlist: { name: 'Big', tracks: tracks(2500) },
      maybeTruncated: false,
    });
    const res = await readSpotifyLink(URL_);
    expect(res.ok && res.playlists.map((p) => p.playlist.tracks.length)).toEqual([1000, 1000, 500]);
  });

  it('reports an empty playlist', async () => {
    mocks.native = true;
    mocks.fetchEmbed.mockResolvedValue({ status: 200, html: embedHtml(0) });
    expect(await readSpotifyLink(URL_)).toEqual({ ok: false, error: 'empty' });
  });

  it.each([
    [404, '', 'private_or_missing'],
    [429, '', 'rate_limited'],
    [503, '', 'network'],
    [200, '<html>new design</html>', 'changed'],
  ])('phone: status %i %s -> %s', async (status, html, error) => {
    mocks.native = true;
    mocks.fetchEmbed.mockResolvedValue({ status, html });
    expect(await readSpotifyLink(URL_)).toEqual({ ok: false, error });
  });

  it('phone: a failed request is a network error', async () => {
    mocks.native = true;
    mocks.fetchEmbed.mockRejectedValue(new Error('offline'));
    expect(await readSpotifyLink(URL_)).toEqual({ ok: false, error: 'network' });
  });

  it.each([
    [new HubError('spotify_not_found', 404), 'private_or_missing'],
    [new HubError('spotify_unavailable', 502), 'changed'],
    [new HubError('rate_limited', 429), 'rate_limited'],
    [new HubError('network', 0), 'network'],
    [new HubError('not_found', 404, 'Unknown endpoint'), 'hub_outdated'],
    [new HubError('invalid_request', 400), 'hub_outdated'],
    [new HubError('internal_error', 500), 'network'],
  ])('web: %s -> %s', async (err, error) => {
    mocks.hubPlaylist.mockRejectedValue(err);
    expect(await readSpotifyLink(URL_)).toEqual({ ok: false, error });
  });

  it('resolves a short link on the phone', async () => {
    mocks.native = true;
    mocks.resolveShort.mockResolvedValue(`${URL_}?si=x\n`);
    mocks.fetchEmbed.mockResolvedValue({ status: 200, html: embedHtml(2) });
    expect(await readSpotifyLink(SHORT)).toMatchObject({ ok: true });
    expect(mocks.resolveShort).toHaveBeenCalledWith('AbCd1234');
    expect(mocks.fetchEmbed).toHaveBeenCalledWith(ID);
  });

  it('phone: a short link that leads nowhere fails as such', async () => {
    mocks.native = true;
    mocks.resolveShort.mockResolvedValue('https://example.com\nnothing');
    expect(await readSpotifyLink(SHORT)).toEqual({ ok: false, error: 'short_link_failed' });
  });

  it('resolves a short link through the Hub on the web', async () => {
    mocks.hubShort.mockResolvedValue({ id: ID });
    mocks.hubPlaylist.mockResolvedValue({
      playlist: { name: 'Mix', tracks: tracks(1) },
      maybeTruncated: false,
    });
    expect(await readSpotifyLink(SHORT)).toMatchObject({ ok: true });
    expect(mocks.hubPlaylist).toHaveBeenCalledWith(ID);
  });

  it('web: a short link unknown to the Hub', async () => {
    mocks.hubShort.mockRejectedValue(new HubError('spotify_not_found', 404));
    expect(await readSpotifyLink(SHORT)).toEqual({ ok: false, error: 'private_or_missing' });
  });
});

const HEADER = 'Track URI,Track Name,Artist Name(s),Duration (ms)\n';
const csv = (title: string) => `${HEADER}spotify:track:0123456789abcdefghijkl,${title},Band,1000\n`;

/** Minimal zip with stored (uncompressed) entries. */
function zipOf(entries: [string, string][]): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const locals: number[] = [];
  const central: number[] = [];
  const u16 = (n: number) => [n & 255, (n >> 8) & 255];
  const u32 = (n: number) => [...u16(n & 0xffff), ...u16(n >>> 16)];
  for (const [name, text] of entries) {
    const n = enc.encode(name);
    const d = enc.encode(text);
    const sizes = [...u32(d.length), ...u32(d.length), ...u16(n.length), ...u16(0)];
    central.push(...u32(0x02014b50), ...Array<number>(16).fill(0), ...sizes);
    central.push(...Array<number>(10).fill(0), ...u32(locals.length), ...n);
    locals.push(...u32(0x04034b50), ...Array<number>(14).fill(0), ...sizes, ...n, ...d);
  }
  const end = [...u32(0x06054b50), ...u32(0), ...u16(entries.length), ...u16(entries.length)];
  end.push(...u32(central.length), ...u32(locals.length), ...u16(0));
  return new Uint8Array([...locals, ...central, ...end]);
}

describe('readSpotifyLink on the phone', () => {
  it('rejects an embed page over 2 MiB as changed', async () => {
    mocks.native = true;
    mocks.fetchEmbed.mockResolvedValue({ status: 200, html: 'a'.repeat(2 * 1024 * 1024 + 1) });
    expect(await readSpotifyLink(URL_)).toEqual({ ok: false, error: 'changed' });
  });
});

describe('readSpotifyFiles', () => {
  it('reads a valid CSV', async () => {
    expect(await readSpotifyFiles([new File([csv('One')], 'Mi_lista.csv')])).toEqual({
      playlists: [
        {
          playlist: {
            name: 'Mi lista',
            tracks: [
              {
                title: 'One',
                artists: ['Band'],
                durationMs: 1000,
                spotifyId: '0123456789abcdefghijkl',
              },
            ],
          },
          maybeTruncated: false,
        },
      ],
      errors: [],
    });
  });

  it('reads a zip with 2 CSV files, also without the .zip extension', async () => {
    const bytes = zipOf([
      ['a.csv', csv('One')],
      ['b.csv', csv('Two')],
    ]);
    for (const name of ['export.zip', 'export']) {
      const res = await readSpotifyFiles([new File([bytes], name)]);
      expect(res.errors).toEqual([]);
      expect(res.playlists.map((p) => p.playlist.name)).toEqual(['a', 'b']);
    }
  });

  it('names a foreign file without stopping the others', async () => {
    const res = await readSpotifyFiles([
      new File(['x,y\n1,2\n'], 'bank.csv'),
      new File(['hello'], 'photo.jpg'),
      new File([csv('One')], 'ok.csv'),
    ]);
    expect(res.playlists).toHaveLength(1);
    expect(res.errors).toEqual([
      { fileName: 'bank.csv', error: 'not_exportify' },
      { fileName: 'photo.jpg', error: 'not_exportify' },
    ]);
  });

  it('names a bad entry inside a zip and keeps the good one', async () => {
    const bytes = zipOf([
      ['bad.csv', 'x,y\n1,2\n'],
      ['ok.csv', csv('One')],
    ]);
    const res = await readSpotifyFiles([new File([bytes], 'e.zip')]);
    expect(res.playlists).toHaveLength(1);
    expect(res.errors).toEqual([{ fileName: 'bad.csv', error: 'not_exportify' }]);
  });

  it('refuses a too big file before reading it', async () => {
    const file = new File([csv('One')], 'huge.csv');
    Object.defineProperty(file, 'size', { value: 21 * 1024 * 1024 });
    const read = vi.spyOn(file, 'arrayBuffer');
    expect(await readSpotifyFiles([file])).toEqual({
      playlists: [],
      errors: [{ fileName: 'huge.csv', error: 'too_big' }],
    });
    expect(read).not.toHaveBeenCalled();
  });

  it.each([
    ['a zip without CSV files', new File([zipOf([['a.txt', 'hi']])], 'e.zip'), 'empty'],
    ['a broken zip', new File(['nope'], 'e.zip'), 'bad_zip'],
    ['a CSV without songs', new File([HEADER], 'e.csv'), 'empty'],
  ])('reports %s', async (_, file, error) => {
    expect((await readSpotifyFiles([file])).errors).toEqual([{ fileName: file.name, error }]);
  });

  it('reports a file that cannot be read', async () => {
    const file = new File([csv('One')], 'gone.csv');
    vi.spyOn(file, 'arrayBuffer').mockRejectedValue(new Error('NotReadableError'));
    expect((await readSpotifyFiles([file])).errors).toEqual([
      { fileName: 'gone.csv', error: 'unreadable' },
    ]);
  });

  it('splits a long CSV', async () => {
    const rows = Array.from({ length: 1500 }, (_, i) => `,Song ${i},Band,1000`).join('\n');
    const res = await readSpotifyFiles([new File([HEADER + rows], 'long.csv')]);
    expect(res.playlists.map((p) => p.playlist.tracks.length)).toEqual([1000, 500]);
  });
});
