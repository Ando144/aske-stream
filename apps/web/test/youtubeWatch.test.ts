import { describe, expect, it } from 'vitest';
import type { Track } from '@aske/shared';
import { watchLinksForIds, watchVideosLinks } from '../src/export/youtubeWatch';

function track(id: string, source: Track['source'], sourceRef: string | null): Track {
  return {
    id,
    title: id,
    artist: '',
    album: '',
    durationMs: 1000,
    sizeBytes: 1,
    bitrateKbps: null,
    hasCover: false,
    kind: 'music',
    source,
    sourceRef,
    likedAt: null,
    createdAt: 0,
  };
}

function library(list: Track[]) {
  return {
    ids: list.map((t) => t.id),
    tracks: Object.fromEntries(list.map((t) => [t.id, t])),
  };
}

const videoId = (n: number) => `vid${String(n).padStart(8, '0')}`;
const videos = (count: number) =>
  library(Array.from({ length: count }, (_, i) => track(`t${i}`, 'youtube', videoId(i))));
const linksFor = (count: number) => {
  const { ids, tracks } = videos(count);
  return watchVideosLinks(ids, tracks).links;
};

describe('watchVideosLinks', () => {
  it('returns no links without videos', () => {
    expect(watchVideosLinks([], {})).toEqual({ links: [], withoutId: 0, duplicates: 0 });
  });

  it.each([1, 50])('returns one link for %i videos', (count) => {
    const links = linksFor(count);
    expect(links).toHaveLength(1);
    expect(links[0]).toMatchObject({ from: 1, to: count });
  });

  it('splits 51 videos in two links', () => {
    expect(linksFor(51).map(({ from, to }) => [from, to])).toEqual([
      [1, 50],
      [51, 51],
    ]);
  });

  it('splits 120 videos in three links', () => {
    expect(linksFor(120).map(({ from, to }) => [from, to])).toEqual([
      [1, 50],
      [51, 100],
      [101, 120],
    ]);
  });

  it('ignores and counts tracks without a known video', () => {
    const { ids, tracks } = library([
      track('a', 'file', videoId(1)),
      track('b', 'youtube', null),
      track('c', 'youtube', 'a'.repeat(64)),
      track('d', null, videoId(2)),
      track('e', 'youtube', videoId(3)),
    ]);
    const result = watchVideosLinks([...ids, 'gone'], tracks);
    expect(result.withoutId).toBe(5);
    expect(result.links).toHaveLength(1);
  });

  it('removes repeated videos, keeping the first position', () => {
    const { ids, tracks } = library([
      track('a', 'youtube', videoId(2)),
      track('b', 'youtube', videoId(1)),
      track('c', 'youtube', videoId(2)),
    ]);
    const result = watchVideosLinks(ids, tracks);
    expect(result.duplicates).toBe(1);
    expect(result.links).toEqual([
      {
        url: `https://www.youtube.com/watch_videos?video_ids=${videoId(2)},${videoId(1)}`,
        from: 1,
        to: 2,
      },
    ]);
  });

  it('builds URLs with only valid ids and raw commas', () => {
    const { ids, tracks } = library([
      track('a', 'youtube', 'abc_DEF-123'),
      track('b', 'youtube', 'bad id,&x=1'),
      track('c', 'youtube', 'ZYX-987_wvu'),
    ]);
    expect(watchVideosLinks(ids, tracks).links.map((l) => l.url)).toEqual([
      'https://www.youtube.com/watch_videos?video_ids=abc_DEF-123,ZYX-987_wvu',
    ]);
  });
});

describe('watchLinksForIds', () => {
  it('returns no links without ids', () => {
    expect(watchLinksForIds([])).toEqual([]);
  });

  it('splits the ids in blocks of 50', () => {
    const ids = Array.from({ length: 51 }, (_, i) => videoId(i));
    expect(watchLinksForIds(ids).map(({ from, to }) => [from, to])).toEqual([
      [1, 50],
      [51, 51],
    ]);
  });

  it('skips invalid and repeated ids', () => {
    expect(watchLinksForIds([videoId(1), 'bad,id', videoId(1)])).toEqual([
      { url: `https://www.youtube.com/watch_videos?video_ids=${videoId(1)}`, from: 1, to: 1 },
    ]);
  });
});
