/** How someone listens, told with fixed rules that can be explained in one sentence. */
import type { Insights } from '../stats/insights';

export type PersonalityKind =
  'explorer' | 'loyal' | 'owl' | 'early' | 'weekend' | 'eclectic' | 'steady';

export interface Personality {
  kind: PersonalityKind;
  /** The figure that explains it: a percentage, a number of artists or of days. */
  value: number;
}

export interface PersonalityInput {
  plays: number;
  distinctArtists: number;
  activeDays: number;
  topArtistPlays: number;
  /** null when there is no earlier history to compare with. */
  newArtists: number | null;
  hours: number[]; // 24, minutes
  weekdays: number[]; // 7, minutes, Monday first
}

const EXPLORER_SHARE = 0.4;
const EXPLORER_MIN_ARTISTS = 10;
const LOYAL_SHARE = 0.3;
const OWL_SHARE = 0.35;
const OWL_HOURS = [22, 23, 0, 1, 2, 3, 4];
const EARLY_SHARE = 0.35;
const EARLY_HOURS = [6, 7, 8, 9];
const WEEKEND_SHARE = 0.45;
const ECLECTIC_SHARE = 0.08;
const ECLECTIC_MIN_ARTISTS = 30;

export function personalityInput(insights: Insights): PersonalityInput {
  const { recap, discoveries, hours, weekdays } = insights;
  return {
    plays: recap.plays,
    distinctArtists: recap.distinctArtists,
    activeDays: recap.activeDays,
    topArtistPlays: recap.topArtists[0]?.plays ?? 0,
    newArtists: discoveries ? discoveries.artists : null,
    hours,
    weekdays,
  };
}

interface Match extends Personality {
  /** How far past its threshold, as a fraction of it. */
  excess: number;
}

const ratio = (part: number, whole: number): number => (whole > 0 ? part / whole : 0);
const sum = (values: number[]): number => values.reduce((total, v) => total + v, 0);
const percent = (share: number): number => Math.round(share * 100);

/** A rule that asks for at least `threshold`; null when it is not reached. */
function atLeast(
  kind: PersonalityKind,
  share: number,
  threshold: number,
  value = percent(share),
): Match | null {
  return share >= threshold ? { kind, value, excess: share / threshold - 1 } : null;
}

function artistRules(input: PersonalityInput): (Match | null)[] {
  const { plays, distinctArtists, topArtistPlays, newArtists } = input;
  const top = ratio(topArtistPlays, plays);
  const fresh = newArtists ?? 0;
  const explorer =
    fresh >= EXPLORER_MIN_ARTISTS
      ? atLeast('explorer', ratio(fresh, distinctArtists), EXPLORER_SHARE, fresh)
      : null;
  const eclectic: Match | null =
    distinctArtists >= ECLECTIC_MIN_ARTISTS && top < ECLECTIC_SHARE
      ? { kind: 'eclectic', value: distinctArtists, excess: 1 - top / ECLECTIC_SHARE }
      : null;
  return [explorer, atLeast('loyal', top, LOYAL_SHARE), eclectic];
}

function timeRules({ hours, weekdays }: PersonalityInput): (Match | null)[] {
  const day = sum(hours);
  const between = (at: number[]) => ratio(sum(at.map((h) => hours[h] ?? 0)), day);
  const weekend = ratio((weekdays[5] ?? 0) + (weekdays[6] ?? 0), sum(weekdays));
  return [
    atLeast('owl', between(OWL_HOURS), OWL_SHARE),
    atLeast('early', between(EARLY_HOURS), EARLY_SHARE),
    atLeast('weekend', weekend, WEEKEND_SHARE),
  ];
}

/** The rule that goes furthest past its threshold; `steady` when none applies. */
export function personalityOf(input: PersonalityInput): Personality {
  const matches = [...artistRules(input), ...timeRules(input)].filter((m) => m !== null);
  const [best] = matches.sort((a, b) => b.excess - a.excess);
  if (!best) return { kind: 'steady', value: input.activeDays };
  return { kind: best.kind, value: best.value };
}
