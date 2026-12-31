/** The yearly stories: which scenes there are, what each one says and which music fits it. */
import { t } from '../i18n';
import type { Insights } from '../stats/insights';
import type { TopTrack } from '../stats/recap';
import { buildData, hasEnough, type SongRef, type StoryData } from './data';

export type { StoryData };

export type SceneId =
  | 'intro'
  | 'minutes'
  | 'artist'
  | 'songs'
  | 'clock'
  | 'streak'
  | 'discoveries'
  | 'personality'
  | 'summary';

export interface Scene {
  id: SceneId;
  /** Whole content as text: aria-label and tests. */
  label: string;
  /** Songs whose music fits this scene, best first. */
  music: { title: string; artist: string }[];
}

export interface StoryDeck {
  year: number;
  scenes: Scene[];
  data: StoryData;
}

const ORDER: SceneId[] = [
  'intro',
  'minutes',
  'artist',
  'songs',
  'clock',
  'streak',
  'discoveries',
  'personality',
  'summary',
];
/** With fewer listens than this there is only the short version. */
const FEW_PLAYS = 10;
const SHORT: SceneId[] = ['intro', 'minutes', 'artist', 'summary'];
const MUSIC_CHOICES = 5;

type Words = (string | number | null | undefined)[];

/** What each scene says, in the order it is read on the screen. */
const WORDS: Record<SceneId, (data: StoryData) => Words> = {
  intro: (d) => [t('stories.intro.kicker'), d.year, d.sinceNote ?? t('stories.intro.sub')],
  minutes: (d) => [
    t('stories.minutes.kicker'),
    `${d.format.format(d.minutes)} ${t('stories.minutes.label')}`,
    d.equivalent,
    d.bestMonth && `${t('stories.streak.bestMonth')}: ${d.bestMonth.name}`,
  ],
  artist: (d) => [t('stories.artist.kicker'), d.artist?.name, d.artist?.plays, d.artist?.minutes],
  songs: (d) => [
    t('stories.songs.title'),
    ...d.songs.map(
      (s, i) => `${i + 1}. ${[s.title, s.artist, s.plays].filter(Boolean).join(', ')}`,
    ),
  ],
  clock: (d) => [
    `${t('stories.clock.hour')}: ${d.favouriteHour}:00`,
    `${t('stories.clock.day')}: ${d.favouriteDay}`,
  ],
  streak: (d) => [
    t('stories.streak.kicker'),
    `${d.streakDays} ${t('stories.streak.label')}`,
    d.bestMonth && `${t('stories.streak.bestMonth')}: ${d.bestMonth.name}`,
  ],
  discoveries: (d) => [
    t('stories.discoveries.kicker'),
    d.discoveries && `${d.format.format(d.discoveries.count)} ${d.discoveries.label}`,
    d.discoveries?.extra,
    d.discoveries?.topArtist && `${t('stories.discoveries.top')}: ${d.discoveries.topArtist}`,
  ],
  personality: (d) => [t('stories.personality.kicker'), d.personality?.name, d.personality?.reason],
  summary: (d) => [
    t('stories.summary.title', { year: d.year }),
    `${d.format.format(d.minutes)} ${t('stories.minutes.label')}`,
    d.topArtists.length > 0 ? `${t('stories.summary.artists')}: ${d.topArtists.join(', ')}` : null,
    d.songs.length > 0
      ? `${t('stories.songs.short')}: ${d.songs
          .slice(0, 3)
          .map((s) => s.title)
          .join(', ')}`
      : null,
    d.personality && `${t('stories.personality.kicker')}: ${d.personality.name}`,
    d.sinceNote,
  ],
};

const labelOf = (id: SceneId, data: StoryData): string =>
  WORDS[id](data)
    .filter((word) => word !== null && word !== undefined && word !== '')
    .map((word) => String(word).replace(/\.$/, ''))
    .join('. ');

/** The songs of the artist a scene is about go first; otherwise each scene starts elsewhere. */
function musicOf(id: SceneId, top: TopTrack[], insights: Insights): SongRef[] {
  const artist =
    id === 'artist'
      ? insights.recap.topArtists[0]?.artist
      : id === 'discoveries'
        ? insights.discoveries?.topArtist
        : null;
  const theirs = top.filter((s) => s.artist === artist);
  const start = id === 'songs' || id === 'summary' ? 0 : ORDER.indexOf(id) % (top.length || 1);
  const rotated = [...top.slice(start), ...top.slice(0, start)];
  return [...theirs, ...rotated.filter((s) => !theirs.includes(s))]
    .slice(0, MUSIC_CHOICES)
    .map(({ title, artist: by }) => ({ title, artist: by }));
}

export function buildDeck(year: number, insights: Insights): StoryDeck {
  const data = buildData(year, insights);
  const few = insights.recap.plays < FEW_PLAYS;
  const included = (id: SceneId): boolean => {
    if (few && !SHORT.includes(id)) return false;
    return hasEnough[id as keyof typeof hasEnough]?.(data) ?? true;
  };
  const scenes = ORDER.filter(included).map((id) => ({
    id,
    label: labelOf(id, data),
    music: musicOf(id, insights.recap.topTracks, insights),
  }));
  return { year, scenes, data };
}
