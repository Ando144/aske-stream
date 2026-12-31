/** The whole year on one bill, to share. */
import {
  AMBER,
  CREAM,
  drawHills,
  drawLine,
  drawSun,
  drawSunburst,
  INK,
  RUST,
} from '../../draw/canvas';
import { t } from '../../i18n';
import { songKey, type StoryData } from '../data';
import {
  background,
  body,
  cover,
  display,
  enter,
  fit,
  footer,
  pop,
  spin,
  step,
  write,
  CENTER,
  SIDE,
  TEXT_WIDTH,
  type SceneDraw,
  type TextSpec,
} from './kit';

const CARD_TOP = 332;
const CARD_BOTTOM = 788;
const CARD_PAD = 20;
const HEADING = 30;
const BETWEEN = 16;
const LIST_WIDTH = TEXT_WIDTH - CARD_PAD * 2;

const THUMB = 34;
const NUMBER_INDENT = 34;
const NAME_LINE = 1.16;
const NAME_SIZES = [30, 26, 22, 20, 18];

interface List {
  heading: string;
  rows: { text: string; art?: string }[];
}

function lists(data: StoryData): List[] {
  return [
    { heading: t('stories.summary.artists'), rows: data.topArtists.map((text) => ({ text })) },
    {
      heading: t('stories.songs.short'),
      rows: data.songs.slice(0, 3).map((s) => ({ text: s.title, art: songKey(s) })),
    },
  ].filter((list) => list.rows.length > 0);
}

type Entry = List['rows'][number];

const nameSpec = ({ text, art }: Entry, max: number): TextSpec => ({
  text: text.toLocaleUpperCase(),
  font: display(max),
  max,
  min: 17,
  maxLines: 3,
  height: max * NAME_LINE * 3,
  width: LIST_WIDTH - (art === undefined ? NUMBER_INDENT : THUMB + 12),
});

/** The largest type with which both lists end above the foot of the card. */
function layout(ctx: CanvasRenderingContext2D, data: StoryData) {
  const all = lists(data);
  const fixed = CARD_PAD * 2 + all.length * HEADING + (all.length - 1) * BETWEEN - 6;
  let result = { lists: [] as (List & { heights: number[] })[], max: 0, height: 0 };
  for (const max of NAME_SIZES) {
    const measured = all.map((list) => ({
      ...list,
      heights: list.rows.map((entry) => {
        const { lines, size } = fit(ctx, data, nameSpec(entry, max));
        return Math.max(THUMB + 6, max + 14, lines.length * size * NAME_LINE + 8);
      }),
    }));
    const rows = measured.flatMap((list) => list.heights).reduce((total, h) => total + h, 0);
    result = { lists: measured, max, height: fixed + rows };
    if (CARD_TOP + result.height <= CARD_BOTTOM) break;
  }
  return result;
}

function drawEntry(
  ctx: CanvasRenderingContext2D,
  data: StoryData,
  entry: Entry,
  { place, top, height, max }: { place: number; top: number; height: number; max: number },
): void {
  const x = SIDE + CARD_PAD;
  const { art } = entry;
  const spec = nameSpec(entry, max);
  if (art === undefined) {
    ctx.fillStyle = RUST;
    ctx.font = display(30);
    ctx.textAlign = 'left';
    drawLine(ctx, String(place), { x, top, lineHeight: height });
  } else {
    cover(ctx, data, { key: art, x, y: top + (height - THUMB) / 2, size: THUMB });
  }
  const { lines, size } = fit(ctx, data, spec);
  write(ctx, data, {
    ...spec,
    x: x + (art === undefined ? NUMBER_INDENT : THUMB + 12),
    top: top + (height - lines.length * size * NAME_LINE) / 2,
    lineHeight: NAME_LINE,
    align: 'left',
    color: INK,
  });
}

/** A cream card with the top three of each; as tall as what it holds. */
function drawCard(ctx: CanvasRenderingContext2D, data: StoryData, progress: number): void {
  const { lists: shown, max, height } = layout(ctx, data);
  if (shown.length === 0) return;
  enter(ctx, step(progress, 0.25, 0.55), { dy: 60 }, () => {
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.roundRect(SIDE, CARD_TOP, TEXT_WIDTH, height, 18);
    ctx.fill();
  });
  let top = CARD_TOP + CARD_PAD;
  let order = 0;
  for (const list of shown) {
    const headingTop = top;
    enter(ctx, step(progress, 0.3, 0.6), {}, () => {
      ctx.fillStyle = RUST;
      ctx.font = body(17, 800);
      ctx.textAlign = 'left';
      drawLine(ctx, list.heading, { x: SIDE + CARD_PAD, top: headingTop, lineHeight: 22 });
    });
    top += HEADING;
    list.rows.forEach((entry, i) => {
      const at = { place: i + 1, top, height: list.heights[i] ?? 0, max };
      const amount = step(progress, 0.35 + order * 0.07, 0.6 + order * 0.07);
      enter(ctx, amount, { dx: 60 }, () => drawEntry(ctx, data, entry, at));
      top += at.height;
      order += 1;
    });
    top += BETWEEN;
  }
}

function drawHead(ctx: CanvasRenderingContext2D, data: StoryData, progress: number): void {
  pop(ctx, step(progress, 0, 0.35), { x: CENTER, y: 138 }, () => {
    write(ctx, data, {
      text: t('stories.summary.title', { year: data.year }).toLocaleUpperCase(),
      font: display(76),
      max: 76,
      min: 44,
      maxLines: 1,
      top: 96,
      color: INK,
    });
  });
  enter(ctx, step(progress, 0.15, 0.45), { dy: 24 }, () => {
    write(ctx, data, {
      text: data.format.format(data.minutes),
      font: display(84),
      max: 84,
      min: 50,
      maxLines: 1,
      top: 184,
      color: INK,
    });
    write(ctx, data, {
      text: t('stories.minutes.label'),
      font: body(21, 800),
      max: 21,
      min: 16,
      maxLines: 1,
      top: 280,
      color: INK,
    });
  });
}

function drawBase(ctx: CanvasRenderingContext2D, data: StoryData, progress: number): void {
  const { personality, sinceNote } = data;
  if (personality) {
    enter(ctx, step(progress, 0.7, 0.95), { dy: 30 }, () => {
      write(ctx, data, {
        text: t('stories.personality.kicker'),
        font: body(17, 800),
        max: 17,
        min: 14,
        maxLines: 1,
        top: 798,
        color: AMBER,
      });
      write(ctx, data, {
        text: personality.name.toLocaleUpperCase(),
        font: display(44),
        max: 44,
        min: 28,
        maxLines: 1,
        top: 822,
        color: CREAM,
      });
    });
  }
  if (sinceNote) {
    enter(ctx, step(progress, 0.8, 1), {}, () => {
      write(ctx, data, {
        text: sinceNote,
        font: body(15),
        max: 15,
        min: 12,
        maxLines: 2,
        top: personality ? 874 : 830,
        color: CREAM,
      });
    });
  }
}

export const drawSummary: SceneDraw = (ctx, data, progress, timeMs) => {
  background(ctx, AMBER);
  drawSunburst(ctx, spin(timeMs));
  drawSun(ctx);
  drawHills(ctx);

  drawHead(ctx, data, progress);
  drawCard(ctx, data, progress);
  drawBase(ctx, data, progress);
  footer(ctx, data);
};
