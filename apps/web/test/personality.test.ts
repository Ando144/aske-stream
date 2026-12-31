import { describe, expect, it } from 'vitest';
import { personalityOf, type PersonalityInput } from '../src/stories/personality';

/** A listener that fits no rule: the base of every case. */
const base: PersonalityInput = {
  plays: 200,
  distinctArtists: 20,
  activeDays: 90,
  topArtistPlays: 30,
  newArtists: null,
  hours: Array<number>(24).fill(10),
  weekdays: Array<number>(7).fill(10),
};

/** `share` of the minutes in the given hours, the rest at noon. */
function hoursWith(at: number[], share: number): number[] {
  const hours = Array<number>(24).fill(0);
  for (const hour of at) hours[hour] = (share * 1000) / at.length;
  hours[13] = (1 - share) * 1000;
  return hours;
}

const kindOf = (patch: Partial<PersonalityInput>) => personalityOf({ ...base, ...patch }).kind;

describe('personalityOf', () => {
  it('is steady when no rule applies', () => {
    expect(personalityOf(base)).toEqual({ kind: 'steady', value: 90 });
  });

  it('explorer: many new artists', () => {
    expect(personalityOf({ ...base, newArtists: 12 })).toEqual({ kind: 'explorer', value: 12 });
    expect(kindOf({ newArtists: 7 })).toBe('steady'); // too small a share
    expect(kindOf({ distinctArtists: 12, newArtists: 9 })).toBe('steady'); // too few
  });

  it('loyal: one artist with 30 % or more', () => {
    expect(personalityOf({ ...base, topArtistPlays: 60 })).toEqual({ kind: 'loyal', value: 30 });
    expect(kindOf({ topArtistPlays: 59 })).toBe('steady');
  });

  it('night owl: 35 % or more between 22 and 5', () => {
    expect(kindOf({ hours: hoursWith([22, 0, 4], 0.4) })).toBe('owl');
    expect(kindOf({ hours: hoursWith([22, 0, 4], 0.3) })).toBe('steady');
    expect(kindOf({ hours: hoursWith([5, 21], 0.6) })).toBe('steady');
  });

  it('early bird: 35 % or more between 6 and 10', () => {
    expect(kindOf({ hours: hoursWith([6, 9], 0.4) })).toBe('early');
    expect(kindOf({ hours: hoursWith([10, 11], 0.6) })).toBe('steady');
  });

  it('weekend: 45 % or more on Saturday and Sunday', () => {
    expect(kindOf({ weekdays: [11, 11, 11, 11, 11, 23, 22] })).toBe('weekend');
    expect(kindOf({ weekdays: [12, 12, 12, 12, 12, 20, 20] })).toBe('steady');
  });

  it('eclectic: first artist under 8 % and 30 artists or more', () => {
    expect(personalityOf({ ...base, distinctArtists: 30, topArtistPlays: 10 })).toEqual({
      kind: 'eclectic',
      value: 30,
    });
    expect(kindOf({ distinctArtists: 29, topArtistPlays: 10 })).toBe('steady');
    expect(kindOf({ distinctArtists: 30, topArtistPlays: 16 })).toBe('steady');
  });

  it('gives the one that goes furthest past its threshold', () => {
    const hours = hoursWith([23], 0.7); // twice the threshold
    expect(kindOf({ hours, topArtistPlays: 70 })).toBe('owl');
    expect(kindOf({ hours, topArtistPlays: 180 })).toBe('loyal');
  });

  it('does not fail without music', () => {
    const empty = { ...base, plays: 0, topArtistPlays: 0, distinctArtists: 0, activeDays: 0 };
    const silent = { hours: Array<number>(24).fill(0), weekdays: Array<number>(7).fill(0) };
    expect(personalityOf({ ...empty, ...silent }).kind).toBe('steady');
  });
});
