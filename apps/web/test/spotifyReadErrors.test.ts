import { splitLongPlaylist } from '@aske/shared/spotify/text';
import { describe, expect, it } from 'vitest';
import { en } from '../src/i18n/en';
import { errorAction, fileErrorText, linksIn, splitNotices } from '../src/spotify/readErrors';
import type { FileError, ReadError, ReadPlaylist } from '../src/spotify/source';

const ACTIONS: Record<ReadError, string> = {
  invalid_link: 'guideCopyLink',
  not_playlist: 'guideCopyLink',
  short_link_failed: 'guideCopyLink',
  private_or_missing: 'guideMakePublic',
  empty: 'file',
  changed: 'file',
  network: 'retry',
  rate_limited: 'retry',
  hub_outdated: 'retry',
};

describe('errorAction', () => {
  it.each(Object.entries(ACTIONS))('%s has a text and the action %s', (error, action) => {
    const result = errorAction(error as ReadError);
    expect(result.action).toBe(action);
    expect(en[result.text]).toBeTruthy();
    expect(result.actionLabel && en[result.actionLabel]).toBeTruthy();
  });
});

describe('fileErrorText', () => {
  const errors: FileError[] = ['not_exportify', 'too_big', 'bad_zip', 'empty', 'unreadable'];
  it.each(errors)('%s has a text', (error) => {
    expect(en[fileErrorText(error)]).toBeTruthy();
  });
});

describe('linksIn', () => {
  const a = 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M';
  const b = 'https://spotify.link/AbCd1234';

  it('returns one entry per line with a Spotify link, without repeats', () => {
    expect(linksIn(`${a}\n\n${b}\n${a}`)).toEqual([a, b]);
  });

  it('drops the lines of shared text that carry no link', () => {
    expect(linksIn(`Listen to this\n${a}`)).toEqual([a]);
  });

  it('keeps the whole text when nothing looks like a link, so it can be reported', () => {
    expect(linksIn('  hello\nthere ')).toEqual(['hello\nthere']);
  });

  it('returns nothing for blank text', () => {
    expect(linksIn(' \n ')).toEqual([]);
  });
});

describe('splitNotices', () => {
  const playlist = (name: string, count: number): ReadPlaylist[] =>
    splitLongPlaylist({
      name,
      tracks: Array.from({ length: count }, (_, i) => ({
        title: `Song ${i}`,
        artists: [],
        durationMs: 0,
      })),
    }).map((part) => ({ playlist: part, maybeTruncated: false }));

  it('reports the total and the names of a split playlist', () => {
    expect(splitNotices([...playlist('Viajes', 2500), ...playlist('Corta', 12)])).toEqual([
      { name: 'Viajes', tracks: 2500, parts: 3, names: ['Viajes · 1', 'Viajes · 2', 'Viajes · 3'] },
    ]);
  });

  it('says nothing about short playlists that happen to be numbered', () => {
    expect(splitNotices([...playlist('Mix · 1', 30), ...playlist('Mix · 2', 30)])).toEqual([]);
  });

  it('says nothing once only one part is left and the original size is unknown', () => {
    expect(splitNotices(playlist('Viajes', 2500).slice(0, 1))).toEqual([]);
  });

  it('keeps the original total when a part is removed', () => {
    const split = { id: 's1', name: 'Viajes', tracks: 2500, parts: 3 };
    const items = playlist('Viajes', 2500).map((item) => ({ ...item, split }));
    expect(splitNotices([items[0]!, items[2]!])).toEqual([
      { name: 'Viajes', tracks: 2500, parts: 3, names: ['Viajes · 1', 'Viajes · 3'] },
    ]);
  });

  it('counts the whole list for two parts (1000 + 345)', () => {
    const [first, second] = playlist('Viajes', 1345);
    expect(splitNotices([first!, second!])).toEqual([
      { name: 'Viajes', tracks: 1345, parts: 2, names: ['Viajes · 1', 'Viajes · 2'] },
    ]);
  });

  it('counts the whole list when the parts carry the split info', () => {
    const split = { id: 's2', name: 'Viajes', tracks: 1345, parts: 2 };
    const items = playlist('Viajes', 1345).map((item) => ({ ...item, split }));
    expect(splitNotices(items)[0]?.tracks).toBe(1345);
  });
});
