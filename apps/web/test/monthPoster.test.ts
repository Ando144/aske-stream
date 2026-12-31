import { describe, expect, it } from 'vitest';
import { drawMonthPoster, posterContent, posterCopy } from '../src/draw/monthPoster';
import { t } from '../src/i18n';
import type { RecapSummary } from '../src/stats/recap';

interface Drawn {
  text: string;
  y: number;
  size: number;
}

/** Records the text drawn; every letter is half as wide as the font is tall. */
function fakeCtx() {
  const drawn: Drawn[] = [];
  const size = () => Number(/([\d.]+)px/.exec(ctx.font)?.[1]);
  const noop = () => {};
  const ctx = {
    font: '10px sans-serif',
    measureText: (text: string) => ({ width: [...text].length * size() * 0.5 }),
    fillText: (text: string, _x: number, y: number) => drawn.push({ text, y, size: size() }),
    createLinearGradient: () => ({ addColorStop: noop }),
    save: noop,
    restore: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    rect: noop,
    clip: noop,
    fill: noop,
    fillRect: noop,
    drawImage: noop,
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, drawn };
}

const artist = (name: string, plays = 3) => ({ artist: name, plays, minutes: plays * 3 });
const names = ['Luna', 'Faros', 'Nora', 'Marea', 'Kilo', 'Sol', 'Rio', 'Mar', 'Pez', 'Ola'];

function summary(artists: number, patch: Partial<RecapSummary> = {}): RecapSummary {
  return {
    plays: 300,
    skipped: 0,
    minutes: 1842,
    distinctTracks: 97,
    distinctArtists: artists,
    activeDays: 26,
    longestStreakDays: 5,
    topTracks: [{ title: 'Mareas', artist: '', plays: 62, minutes: 200 }],
    topArtists: names.slice(0, artists).map((n, i) => artist(n, 214 - i)),
    ...patch,
  };
}

function draw(recap: RecapSummary) {
  const content = posterContent(recap, 2026, 12)!;
  const copy = posterCopy(content, t, 'es');
  const { ctx, drawn } = fakeCtx();
  drawMonthPoster(ctx, content, copy);
  return { content, copy, drawn, texts: drawn.map((d) => d.text) };
}

describe('posterContent', () => {
  it('has no poster for a month without plays', () => {
    expect(posterContent(summary(0, { plays: 0, skipped: 4 }), 2026, 12)).toBeNull();
  });

  it('falls back to the top song when no artist is known', () => {
    const content = posterContent(summary(0), 2026, 12)!;
    expect(content.headliner).toBeNull();
    expect(content.song?.title).toBe('Mareas');
    expect(content.others).toEqual([]);
  });

  it.each([
    [1, 0],
    [2, 1],
    [5, 4],
    [10, 7],
  ])('with %i artists keeps %i below the headliner', (count, others) => {
    const content = posterContent(summary(count), 2026, 12)!;
    expect(content.headliner).toEqual({ name: 'Luna', plays: 214 });
    expect(content.song).toBeNull();
    expect(content.others).toEqual(names.slice(1, 1 + others));
  });
});

describe('posterCopy', () => {
  it('groups thousands and puts everything in the alternative text', () => {
    const { copy } = draw(summary(3));
    expect(copy.minutes).toBe('1.842');
    for (const part of ['Luna', 'Faros', 'Nora', '1.842', copy.tracks, copy.days, copy.month]) {
      expect(copy.alt).toContain(part);
    }
  });

  it('uses the singular for one of each', () => {
    const recap = summary(1, {
      plays: 1,
      minutes: 1,
      distinctTracks: 1,
      activeDays: 1,
      topArtists: [artist('Luna', 1)],
    });
    const { copy } = draw(recap);
    expect(copy.tracks).toBe(t('poster.tracks', { count: 1 }));
    expect(copy.days).toBe(t('poster.days', { count: 1 }));
    expect(copy.minutesLabel).toBe(t('poster.minutes', { count: 1 }));
    expect(copy.tagline).toBe(t('poster.headliner', { count: 1 }));
  });
});

describe('drawMonthPoster', () => {
  const rows = (drawn: Drawn[]) => drawn.filter((d) => [42, 31, 24].includes(d.size));

  it('draws two rows under a two line headliner and nothing over the sun', () => {
    const { drawn } = draw(
      summary(10, { topArtists: [artist('Lunas Brava'), ...names.slice(1).map((n) => artist(n))] }),
    );
    expect(rows(drawn).map((d) => d.size)).toEqual([42, 42, 31, 31]);
    for (const d of drawn.filter((item) => item.y < 700)) expect(d.y).toBeLessThan(570);
  });

  it('adds the third row when the headliner takes one line', () => {
    const { drawn } = draw(summary(10));
    expect(rows(drawn).map((d) => d.size)).toEqual([42, 42, 31, 31, 24, 24, 24]);
  });

  it('draws no rows with a single artist', () => {
    expect(rows(draw(summary(1)).drawn)).toEqual([]);
  });

  it('shrinks a row that does not fit, then drops names', () => {
    const long = 'Los Extraordinarios';
    const { drawn, texts } = draw(
      summary(3, { topArtists: [artist('Luna'), artist(long), artist(`${long} Dos`)] }),
    );
    const row = drawn.filter((d) => d.text.startsWith(long.toUpperCase()));
    expect(row.length).toBeGreaterThan(0);
    for (const d of row) expect(d.size).toBeGreaterThanOrEqual(22);
    expect(texts).toContain(long.toUpperCase());
  });

  it('shows the song of the month when nobody is known', () => {
    const { texts } = draw(summary(0));
    expect(texts).toContain('MAREAS');
    expect(texts).toContain(t('poster.song'));
  });
});
