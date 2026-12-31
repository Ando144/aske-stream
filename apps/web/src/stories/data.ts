/** Everything the scenes write and draw, worked out once so that drawing stays cheap. */
import { t, useI18n, type MessageKey } from '../i18n';
import type { Insights } from '../stats/insights';
import { personalityInput, personalityOf, type PersonalityKind } from './personality';

export interface SongRef {
  title: string;
  artist: string;
}

export interface StorySong extends SongRef {
  plays: string;
}

export interface CoverImage {
  image: CanvasImageSource;
  width: number;
  height: number;
}

export interface StoryData {
  brand: string;
  year: number;
  /** "Counted since…" when the history begins after the year does. */
  sinceNote: string | null;
  format: Intl.NumberFormat;
  minutes: number;
  /** The minutes told as hours or days; null when there are too few. */
  equivalent: string | null;
  monthMinutes: number[]; // 12
  monthNames: string[]; // 12, short
  bestMonth: { index: number; name: string } | null;
  artist: { name: string; plays: string; minutes: string } | null;
  topArtists: string[]; // up to 3
  songs: StorySong[]; // up to 5
  hours: number[]; // 24
  favouriteHour: number;
  favouriteDay: string;
  streakDays: number;
  discoveries: {
    count: number;
    label: string;
    extra: string | null;
    topArtist: string | null;
  } | null;
  personality: { kind: PersonalityKind; name: string; reason: string } | null;
  /** Filled by `prepareDeck`, keyed with `songKey` and `artistKey`. */
  covers: Map<string, CoverImage>;
}

export const songKey = (song: SongRef): string => `song|${song.title}|${song.artist}`;
export const artistKey = (name: string): string => `artist|${name}`;

const MIN_PLAYS_FOR_PERSONALITY = 10;
const MIN_STREAK = 3;
const MIN_SONGS = 3;
const DAY_MINUTES = 1440;
const TOP_SONGS = 5;
const TOP_ARTISTS = 3;

/** `count` stays a number for 1, which is what picks the singular text. */
const counted = (key: MessageKey, n: number, format: Intl.NumberFormat): string =>
  t(key, { count: n === 1 ? 1 : format.format(n) });

const monthName = (index: number): string => t(`stories.month.${index + 1}` as MessageKey);

function numberFormat(): Intl.NumberFormat {
  const { language } = useI18n.getState();
  // Basque is missing from some browsers' locale data; Spanish writes numbers the same way.
  const locales = language === 'eu' ? ['eu', 'es'] : [language];
  return new Intl.NumberFormat(locales, { useGrouping: 'always', maximumFractionDigits: 1 });
}

function equivalentOf(minutes: number, format: Intl.NumberFormat): string | null {
  if (minutes >= DAY_MINUTES * 2) {
    const days = Math.round((minutes / DAY_MINUTES) * 10) / 10;
    return counted('stories.minutes.days', days, format);
  }
  const hours = Math.round(minutes / 60);
  return hours >= 1 ? counted('stories.minutes.hours', hours, format) : null;
}

function sinceNoteOf({ partial, firstRecordAt }: Insights): string | null {
  if (!partial || firstRecordAt === null) return null;
  const first = new Date(firstRecordAt);
  return t('stories.since', { day: first.getDate(), month: monthName(first.getMonth()) });
}

const indexOfMax = (values: number[]): number => values.indexOf(Math.max(...values));

function artistOf({ recap }: Insights, format: Intl.NumberFormat): StoryData['artist'] {
  const [top] = recap.topArtists;
  if (!top) return null;
  return {
    name: top.artist,
    plays: counted('stats.playsCount', top.plays, format),
    minutes: counted('stats.minutesCount', top.minutes, format),
  };
}

function discoveriesOf(
  { discoveries }: Insights,
  format: Intl.NumberFormat,
): StoryData['discoveries'] {
  if (!discoveries || discoveries.tracks + discoveries.artists === 0) return null;
  const { artists, tracks, topArtist } = discoveries;
  const byArtists = artists > 0;
  const count = byArtists ? artists : tracks;
  return {
    count,
    label: counted(
      byArtists ? 'stories.discoveries.artists' : 'stories.discoveries.songs',
      count,
      format,
    ),
    extra: byArtists && tracks > 0 ? counted('stories.discoveries.andSongs', tracks, format) : null,
    topArtist,
  };
}

function personalityText(insights: Insights, format: Intl.NumberFormat): StoryData['personality'] {
  if (insights.recap.plays < MIN_PLAYS_FOR_PERSONALITY) return null;
  const { kind, value } = personalityOf(personalityInput(insights));
  const artist = insights.recap.topArtists[0]?.artist ?? '';
  return {
    kind,
    name: t(`stories.personality.${kind}`),
    reason: t(`stories.personality.${kind}.why`, {
      count: value === 1 ? 1 : format.format(value),
      artist,
    }),
  };
}

export function buildData(year: number, insights: Insights): StoryData {
  const { recap, hours, weekdays, series } = insights;
  const format = numberFormat();
  const monthMinutes = Array.from({ length: 12 }, (_, i) => series[i]?.minutes ?? 0);
  const best = indexOfMax(monthMinutes);
  return {
    brand: 'Aske Stream',
    year,
    sinceNote: sinceNoteOf(insights),
    format,
    minutes: recap.minutes,
    equivalent: equivalentOf(recap.minutes, format),
    monthMinutes,
    monthNames: monthMinutes.map((_, i) => [...monthName(i)].slice(0, 3).join('')),
    bestMonth: monthMinutes[best] ? { index: best, name: monthName(best) } : null,
    artist: artistOf(insights, format),
    topArtists: recap.topArtists.slice(0, TOP_ARTISTS).map((a) => a.artist),
    songs: recap.topTracks.slice(0, TOP_SONGS).map((s) => ({
      title: s.title,
      artist: s.artist,
      plays: counted('stats.playsCount', s.plays, format),
    })),
    hours,
    favouriteHour: indexOfMax(hours),
    favouriteDay: t(`stories.day.${indexOfMax(weekdays)}` as MessageKey),
    streakDays: recap.longestStreakDays,
    discoveries: discoveriesOf(insights, format),
    personality: personalityText(insights, format),
    covers: new Map(),
  };
}

/** Scenes without enough data are left out, never filled. */
export const hasEnough = {
  artist: (data: StoryData) => data.artist !== null,
  songs: (data: StoryData) => data.songs.length >= MIN_SONGS,
  streak: (data: StoryData) => data.streakDays >= MIN_STREAK,
  discoveries: (data: StoryData) => data.discoveries !== null,
  personality: (data: StoryData) => data.personality !== null,
};
