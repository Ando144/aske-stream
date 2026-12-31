/** The top five, climbing into place from the fifth to the first. */
import { AMBER, CREAM, drawHills, drawLine, INK, RUST } from '../../draw/canvas';
import { LINE_HEIGHT } from '../../draw/fitText';
import { t } from '../../i18n';
import { songKey, type StoryData, type StorySong } from '../data';
import {
  background,
  body,
  cover,
  display,
  enter,
  fit,
  footer,
  rays,
  spin,
  step,
  write,
  CENTER,
  SIDE,
  TEXT_WIDTH,
  type SceneDraw,
} from './kit';

const LIST_TOP = 236;
const ROW = 118;
const GAP = 10;
const COVER = 92;
const COVER_X = SIDE + 58;
const TEXT_X = COVER_X + COVER + 16;
const ROW_TEXT = SIDE + TEXT_WIDTH - TEXT_X - 8;
/** RUST is too faint for small text on the light rows. */
const RUST_DARK = '#8a4308';

function drawRow(
  ctx: CanvasRenderingContext2D,
  data: StoryData,
  song: StorySong,
  { place, top }: { place: number; top: number },
): void {
  const first = place === 1;
  ctx.fillStyle = first ? INK : 'rgba(242, 169, 59, 0.28)';
  ctx.beginPath();
  ctx.roundRect(SIDE - 12, top, TEXT_WIDTH + 24, ROW - GAP, 14);
  ctx.fill();
  ctx.fillStyle = first ? AMBER : RUST;
  ctx.font = display(58);
  ctx.textAlign = 'center';
  drawLine(ctx, String(place), { x: SIDE + 22, top, lineHeight: ROW - GAP });
  cover(ctx, data, { key: songKey(song), x: COVER_X, y: top + 8, size: COVER });

  drawWords(ctx, data, song, { top, first });
}

/** Title, artist and plays, wrapped and centred in the row: long names are not cut. */
function drawWords(
  ctx: CanvasRenderingContext2D,
  data: StoryData,
  song: StorySong,
  { top, first }: { top: number; first: boolean },
): void {
  const box = { width: ROW_TEXT, maxLines: 2 };
  const blocks = [
    { ...box, text: song.title, font: body(23, 800), max: 23, min: 14, maxLines: 3, height: 52 },
    { ...box, text: song.artist, font: body(17), max: 17, min: 12, height: 34 },
    { ...box, text: song.plays, font: body(15), max: 15, min: 12, maxLines: 1 },
  ].filter((spec) => spec.text !== '');
  const heights = blocks.map((spec) => {
    const { lines, size } = fit(ctx, data, spec);
    return lines.length * size * LINE_HEIGHT;
  });
  let y = top + (ROW - GAP - heights.reduce((sum, h) => sum + h, 0)) / 2;
  blocks.forEach((spec, i) => {
    const title = i === 0;
    const color = first ? (title ? CREAM : AMBER) : title ? INK : RUST_DARK;
    y = write(ctx, data, { ...spec, top: y, x: TEXT_X, align: 'left', color });
  });
}

export const drawSongs: SceneDraw = (ctx, data, progress, timeMs) => {
  background(ctx, CREAM);
  rays(
    ctx,
    { x: CENTER, y: -60, radius: 420 },
    { count: 30, angle: spin(timeMs), color: 'rgba(242, 169, 59, 0.3)' },
  );
  ctx.save();
  ctx.translate(0, 180);
  drawHills(ctx);
  ctx.restore();

  enter(ctx, step(progress, 0, 0.25), { dy: 24 }, () => {
    write(ctx, data, {
      text: t('stories.songs.title').toLocaleUpperCase(),
      font: display(54),
      max: 54,
      min: 30,
      maxLines: 1,
      top: 124,
      color: INK,
    });
  });
  const count = data.songs.length;
  data.songs.forEach((song, i) => {
    // The last of the list enters first.
    const order = count - 1 - i;
    const amount = step(progress, 0.1 + order * 0.13, 0.45 + order * 0.13);
    enter(ctx, amount, { dy: 90 }, () =>
      drawRow(ctx, data, song, { place: i + 1, top: LIST_TOP + i * ROW }),
    );
  });
  footer(ctx, data);
};
