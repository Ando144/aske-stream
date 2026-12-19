import { describe, expect, it } from 'vitest';
import { buildRelatedRequest, parseRelatedResponse } from '../src/youtubeRelated';

const panel = (id: string, title: string, by: string, len: string) => ({
  playlistPanelVideoRenderer: {
    videoId: id,
    title: { runs: [{ text: title }] },
    shortBylineText: { runs: [{ text: by }, { text: ' & other' }] },
    lengthText: { simpleText: len },
    thumbnail: { thumbnails: [{ url: 'https://a/small.jpg' }, { url: 'https://a/big.jpg' }] },
  },
});

describe('parseRelatedResponse', () => {
  it('drops the seed and duplicates and keeps the data', () => {
    const json = {
      contents: [
        panel('seedseedse1', 'Seed', 'A', '3:00'),
        panel('abcdefghij2', 'Two', 'Artist', '1:02:03'),
        panel('abcdefghij2', 'Two again', 'Artist', '3:00'),
      ],
    };
    expect(parseRelatedResponse(json, 'seedseedse1')).toEqual([
      {
        id: 'abcdefghij2',
        title: 'Two',
        author: 'Artist',
        duration: 3723,
        thumbnail: 'https://a/big.jpg',
      },
    ]);
  });

  it('falls back to the thumbnail by id and ignores invalid ids', () => {
    const p = panel('abcdefghij3', 'T', 'B', '2:00');
    p.playlistPanelVideoRenderer.thumbnail.thumbnails = [];
    const bad = panel('short', 'X', 'Y', '1:00');
    const [one] = parseRelatedResponse([p, bad]);
    expect(one.thumbnail).toBe('https://i.ytimg.com/vi/abcdefghij3/hqdefault.jpg');
    expect(parseRelatedResponse([p, bad])).toHaveLength(1);
  });

  it('understands compactVideoRenderer', () => {
    const json = {
      a: {
        compactVideoRenderer: {
          videoId: 'abcdefghij4',
          title: { simpleText: 'Web' },
          longBylineText: { runs: [{ text: 'Chan' }] },
          lengthText: { simpleText: '4:05' },
        },
      },
    };
    expect(parseRelatedResponse(json)).toMatchObject([
      { id: 'abcdefghij4', title: 'Web', author: 'Chan', duration: 245 },
    ]);
  });

  it('never throws on garbage', () => {
    for (const v of [{}, null, undefined, 'x', 5, [1, null]]) {
      expect(parseRelatedResponse(v)).toEqual([]);
    }
  });
});

describe('buildRelatedRequest', () => {
  it('builds the music next request', () => {
    const r = buildRelatedRequest('abcdefghijk', 'eu');
    expect(r.url).toBe('https://music.youtube.com/youtubei/v1/next?prettyPrint=false');
    expect(r.headers['X-Youtube-Client-Name']).toBe('67');
    expect(r.headers.Origin).toBe('https://music.youtube.com');
    const body = JSON.parse(r.body);
    expect(body).toMatchObject({
      videoId: 'abcdefghijk',
      playlistId: 'RDAMVMabcdefghijk',
      isAudioOnly: true,
    });
    expect(body.context.client).toMatchObject({ clientName: 'WEB_REMIX', hl: 'eu', gl: 'ES' });
  });
});
