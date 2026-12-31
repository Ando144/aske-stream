import { describe, expect, it } from 'vitest';
import { t } from '../src/i18n';
import { buildInsights } from '../src/stats/insights';
import type { PlayRecord } from '../src/stats/recap';
import { buildDeck, type SceneId, type StoryDeck } from '../src/stories/model';

const NOW = new Date(2027, 0, 2).getTime();
let id = 0;

function play(at: Date, title: string, artist: string): PlayRecord {
  id += 1;
  return {
    id: String(id),
    trackId: title,
    title,
    artist,
    album: '',
    startedAt: at.getTime(),
    listenedSec: 180,
    durationSec: 200,
    skipped: false,
  };
}

/** `count` listens, one a day from `from`, over six songs of three artists. */
function listens(count: number, from: Date, artists = ['Luna', 'Faros', 'Nora']): PlayRecord[] {
  return Array.from({ length: count }, (_, i) => {
    const at = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, 18);
    const song = i % 6 === 0 || i % 4 === 0 ? 0 : i % 6;
    return play(at, `Song ${song}`, artists[song % artists.length] ?? '');
  });
}

const deckOf = (records: PlayRecord[]): StoryDeck =>
  buildDeck(2026, buildInsights(records, { kind: 'year', year: 2026 }, NOW));
const ids = (deck: StoryDeck): SceneId[] => deck.scenes.map((s) => s.id);
const labelOf = (deck: StoryDeck, id: SceneId): string =>
  deck.scenes.find((s) => s.id === id)?.label ?? '';

const fullYear = () => [
  ...listens(60, new Date(2025, 9, 1), ['Old']),
  ...listens(300, new Date(2026, 0, 1)),
];

describe('buildDeck', () => {
  it('has the nine scenes for a full year, in order', () => {
    expect(ids(deckOf(fullYear()))).toEqual([
      'intro',
      'minutes',
      'artist',
      'songs',
      'clock',
      'streak',
      'discoveries',
      'personality',
      'summary',
    ]);
  });

  it('puts the whole content of each scene in its label', () => {
    const deck = deckOf(fullYear());
    expect(labelOf(deck, 'intro')).toContain('2026');
    expect(labelOf(deck, 'minutes')).toContain('900');
    expect(labelOf(deck, 'minutes')).toContain(t('stories.minutes.label'));
    expect(labelOf(deck, 'artist')).toContain('Luna');
    for (const song of ['Song 0', 'Song 1', 'Song 2', 'Song 3', 'Song 5']) {
      expect(labelOf(deck, 'songs')).toContain(song);
    }
    expect(labelOf(deck, 'clock')).toContain('18:00');
    expect(labelOf(deck, 'streak')).toContain('300');
    expect(labelOf(deck, 'discoveries')).toContain('Luna');
    expect(labelOf(deck, 'personality')).toContain(t('stories.personality.kicker'));
    for (const text of ['900', 'Luna', 'Faros', 'Nora', 'Song 0']) {
      expect(labelOf(deck, 'summary')).toContain(text);
    }
  });

  it('gives music to every scene, with the artist first in theirs', () => {
    const deck = deckOf(fullYear());
    for (const scene of deck.scenes) expect(scene.music.length).toBeGreaterThan(0);
    const music = deck.scenes.find((s) => s.id === 'artist')?.music ?? [];
    expect(music[0]?.artist).toBe('Luna');
  });

  it('says since when it counts if the history is partial', () => {
    const deck = deckOf(listens(40, new Date(2026, 10, 14)));
    const since = t('stories.since', { day: 14, month: t('stories.month.11') });
    expect(labelOf(deck, 'intro')).toContain(since);
    expect(labelOf(deck, 'summary')).toContain(since);
    expect(ids(deck)).not.toContain('discoveries');
  });

  it('keeps four scenes with fewer than 10 listens', () => {
    const deck = deckOf(listens(9, new Date(2026, 4, 1)));
    expect(ids(deck)).toEqual(['intro', 'minutes', 'artist', 'summary']);
    expect(labelOf(deck, 'summary')).not.toContain(t('stories.personality.kicker'));
  });

  it('leaves out the artist when none is known', () => {
    const deck = deckOf(listens(40, new Date(2026, 4, 1), ['']));
    expect(ids(deck)).not.toContain('artist');
    expect(ids(deck)).toContain('songs');
    expect(labelOf(deck, 'summary')).not.toContain(t('stories.summary.artists'));
  });

  it('leaves out the songs with fewer than 3 and the streak under 3 days', () => {
    const records = Array.from({ length: 12 }, (_, i) =>
      play(new Date(2026, 2, 1 + (i % 2), 12, i), `Song ${i % 2}`, 'Luna'),
    );
    const deck = deckOf(records);
    expect(ids(deck)).not.toContain('songs');
    expect(ids(deck)).not.toContain('streak');
  });
});
