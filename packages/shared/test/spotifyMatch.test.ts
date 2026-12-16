import { describe, expect, it } from 'vitest';
import {
  MATCH_THRESHOLDS,
  judgeResults,
  scoreCandidate,
  searchQueryFor,
} from '../src/spotify/match';
import type { SearchResult, SourceTrack } from '../src/spotify/types';

const src = (title: string, artists: string[], seconds: number): SourceTrack => ({
  title,
  artists,
  durationMs: seconds * 1000,
});
const video = (id: string, title: string, author: string, duration?: number): SearchResult => ({
  kind: 'video',
  id,
  title,
  author,
  ...(duration === undefined ? {} : { duration }),
  thumbnail: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
  url: `https://www.youtube.com/watch?v=${id}`,
});
const sureId = (t: SourceTrack, results: SearchResult[]) => {
  const verdict = judgeResults(t, results);
  return verdict.kind === 'sure' ? verdict.pick.videoId : verdict.kind;
};

describe('searchQueryFor', () => {
  it.each([
    ['Bohemian Rhapsody - Remastered 2011', ['Queen'], 'Queen Bohemian Rhapsody'],
    ['Heroes - 2017 Remaster', ['David Bowie'], 'David Bowie Heroes'],
    ['Umbrella (feat. JAY-Z)', ['Rihanna', 'JAY-Z'], 'Rihanna Umbrella'],
    ['One More Time - Club Remix', ['Daft Punk'], 'Daft Punk One More Time - Club Remix'],
    ['Oihu', [], 'Oihu'],
  ])('%s', (title, artists, expected) => {
    expect(searchQueryFor(src(title, artists, 200))).toBe(expected);
  });
});

describe('judgeResults', () => {
  const queen = src('Bohemian Rhapsody - Remastered 2011', ['Queen'], 354);
  const official = video('official', 'Queen – Bohemian Rhapsody (Official Video)', 'Queen', 355);

  it.each([
    ['live', video('bad', 'Queen - Bohemian Rhapsody (Live Aid 1985)', 'Queen', 354)],
    ['remix', video('bad', 'Queen - Bohemian Rhapsody (Club Remix)', 'Queen', 354)],
    ['cover', video('bad', 'Bohemian Rhapsody - Queen (Cover)', 'Some Guy', 354)],
    ['en directo', video('bad', 'Queen - Bohemian Rhapsody (en directo)', 'Queen', 354)],
    ['zuzenean', video('bad', 'Queen - Bohemian Rhapsody (zuzenean)', 'Queen', 354)],
    ['karaoke', video('bad', 'Queen - Bohemian Rhapsody (Karaoke)', 'Queen', 354)],
    ['sped up', video('bad', 'Queen - Bohemian Rhapsody (sped up)', 'Queen', 354)],
  ])('prefers the official version over %s', (_, bad) => {
    expect(sureId(queen, [bad, official])).toBe('official');
    expect(scoreCandidate(queen, bad)).toBeLessThan(MATCH_THRESHOLDS.sure);
  });

  it('does not penalise a remix when the original title is a remix', () => {
    const t = src('Cold Heart - PNAU Remix', ['Elton John', 'Dua Lipa'], 202);
    const remix = video('remix', 'Elton John, Dua Lipa - Cold Heart (PNAU Remix)', 'Elton', 203);
    const plain = video('plain', 'Elton John, Dua Lipa - Cold Heart', 'Elton John', 203);
    expect(sureId(t, [plain, remix])).toBe('remix');
  });

  it('does not penalise a variant word that belongs to the song name', () => {
    const t = src('Live Forever', ['Oasis'], 276);
    expect(sureId(t, [video('ok', 'Oasis - Live Forever', 'Oasis', 277)])).toBe('ok');
  });

  it('treats equivalent words across languages as the same variant', () => {
    const t = src('Lau teilatu - Live', ['Itoiz'], 240);
    expect(sureId(t, [video('ok', 'Itoiz - Lau teilatu (zuzenean)', 'Itoiz', 241)])).toBe('ok');
  });

  it('ignores accents', () => {
    const t = src('Canción del mariachi', ['Los Lobos'], 127);
    expect(sureId(t, [video('ok', 'Cancion del Mariachi', 'Los Lobos - Topic', 128)])).toBe('ok');
  });

  it('matches songs in Basque', () => {
    const t = src('Oihu', ['Berri Txarrak'], 215);
    expect(sureId(t, [video('ok', 'Berri Txarrak – Oihu', 'Berri Txarrak', 216)])).toBe('ok');
  });

  it('recognises the artist in a VEVO channel name', () => {
    const t = src('Oihu', ['Berri Txarrak'], 215);
    expect(sureId(t, [video('ok', 'Oihu', 'BerriTxarrakVEVO', 215)])).toBe('ok');
  });

  it('accepts feat. only on the Spotify side', () => {
    const t = src('Umbrella (feat. JAY-Z)', ['Rihanna', 'JAY-Z'], 276);
    expect(sureId(t, [video('ok', 'Umbrella', 'Rihanna - Topic', 276)])).toBe('ok');
  });

  it('accepts feat. only on the YouTube side', () => {
    const t = src('Get Lucky', ['Daft Punk'], 369);
    const r = video('ok', 'Daft Punk ft. Pharrell Williams - Get Lucky', 'Daft Punk', 369);
    expect(sureId(t, [r])).toBe('ok');
  });

  it('is not sure when the duration is very different', () => {
    const r = video('long', 'Queen - Bohemian Rhapsody', 'Queen', 700);
    expect(judgeResults(queen, [r]).kind).toBe('doubtful');
  });

  it('can be sure without a known duration', () => {
    expect(sureId(queen, [video('ok', 'Queen - Bohemian Rhapsody', 'Queen')])).toBe('ok');
  });

  it('is doubtful with two nearly equal candidates', () => {
    const topic = video('topic', 'Bohemian Rhapsody', 'Queen - Topic', 354);
    const verdict = judgeResults(queen, [official, topic]);
    expect(verdict.kind).toBe('doubtful');
  });

  it('returns at most three candidates, best first', () => {
    const results = [360, 354, 366, 372].map((d) =>
      video(`v${d}`, 'Bohemian Rhapsody', 'Queen', d),
    );
    const verdict = judgeResults(queen, results);
    if (verdict.kind !== 'doubtful') throw new Error(`unexpected ${verdict.kind}`);
    expect(verdict.candidates).toHaveLength(3);
    expect(verdict.candidates[0]!.videoId).toBe('v354');
    const scores = verdict.candidates.map((c) => c.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it('is missing without results', () => {
    expect(judgeResults(queen, [])).toEqual({ kind: 'missing' });
  });

  it('is missing when only another song by the artist appears', () => {
    const r = video('other', 'Queen - Radio Ga Ga', 'Queen', 354);
    expect(judgeResults(queen, [r])).toEqual({ kind: 'missing' });
  });

  it('ignores playlist results', () => {
    const list: SearchResult = { ...official, kind: 'playlist', id: 'PL123' };
    expect(judgeResults(queen, [list])).toEqual({ kind: 'missing' });
  });

  it('copies thumbnail and duration from the result', () => {
    expect(judgeResults(queen, [official])).toEqual({
      kind: 'sure',
      pick: {
        videoId: 'official',
        title: official.title,
        author: 'Queen',
        durationSec: 355,
        thumbnail: official.thumbnail,
        score: scoreCandidate(queen, official),
      },
    });
  });
});
