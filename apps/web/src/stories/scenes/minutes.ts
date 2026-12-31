/** The minutes count up over a sun of twelve rays, one per month and as long as its music. */
import { AMBER, CREAM, drawHills, INK, RUST } from '../../draw/canvas';
import { t } from '../../i18n';
import type { StoryData } from '../data';
import {
  background,
  body,
  circle,
  display,
  easeOut,
  enter,
  footer,
  spin,
  step,
  write,
  CENTER,
  type SceneDraw,
} from './kit';

const CHART_Y = 618;
const INNER = 62;
const OUTER = 180;
const LABEL_RADIUS = 204;
const SLICE = Math.PI / 6;
const GAP = 0.035;

function wedge(ctx: CanvasRenderingContext2D, from: number, radius: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(CENTER, CHART_Y, radius, from + GAP, from + SLICE - GAP);
  ctx.arc(CENTER, CHART_Y, INNER, from + SLICE - GAP, from + GAP, true);
  ctx.closePath();
  ctx.fill();
}

function drawMonths(
  ctx: CanvasRenderingContext2D,
  data: StoryData,
  progress: number,
  turn: number,
): void {
  const most = Math.max(1, ...data.monthMinutes);
  data.monthMinutes.forEach((minutes, i) => {
    const grown = step(progress, 0.2 + i * 0.035, 0.55 + i * 0.035);
    const from = -Math.PI / 2 + i * SLICE;
    // A faint track, so the months without music are still there.
    wedge(ctx, from, OUTER, 'rgba(255, 240, 210, 0.08)');
    const length = minutes ? 16 + (minutes / most) * (OUTER - INNER - 16) : 0;
    const best = data.bestMonth?.index === i;
    if (length) wedge(ctx, from, INNER + length * easeOut(grown), best ? CREAM : AMBER);
    const at = from + SLICE / 2;
    ctx.fillStyle = best ? CREAM : 'rgba(255, 240, 210, 0.6)';
    ctx.font = body(15, 800);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const [x, y] = [Math.cos(at) * LABEL_RADIUS, Math.sin(at) * LABEL_RADIUS];
    ctx.fillText((data.monthNames[i] ?? '').toLocaleUpperCase(), CENTER + x, CHART_Y + y);
  });
  // The small sun in the middle turns slowly.
  circle(ctx, CENTER, CHART_Y, INNER - 8, RUST);
  for (let i = 0; i < 12; i += 1) {
    const at = turn * 3 + i * SLICE;
    const [x, y] = [Math.cos(at) * 40, Math.sin(at) * 40];
    circle(ctx, CENTER + x, CHART_Y + y, 4, CREAM);
  }
  circle(ctx, CENTER, CHART_Y, 25, CREAM);
}

function drawFigure(ctx: CanvasRenderingContext2D, data: StoryData, progress: number): void {
  const count = Math.round(data.minutes * easeOut(step(progress, 0.05, 0.85)));
  // Sized with the final figure, so that it does not jump while it counts.
  const size = data.format.format(data.minutes).length > 6 ? 130 : 160;
  ctx.fillStyle = AMBER;
  ctx.font = display(size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(data.format.format(count), CENTER, 288, 476);
  enter(ctx, step(progress, 0.25, 0.55), { dy: 20 }, () => {
    const end = write(ctx, data, {
      text: t('stories.minutes.label').toLocaleUpperCase(),
      font: display(36),
      max: 36,
      min: 24,
      maxLines: 1,
      top: 318, // clear of the comma of «3,266», which hangs below the line
      color: CREAM,
    });
    if (!data.equivalent) return;
    write(ctx, data, {
      text: data.equivalent,
      font: body(21),
      max: 21,
      min: 16,
      maxLines: 1,
      top: end + 4,
      color: AMBER,
    });
  });
}

export const drawMinutes: SceneDraw = (ctx, data, progress, timeMs) => {
  background(ctx, INK);
  ctx.save();
  ctx.translate(0, 205);
  drawHills(ctx);
  ctx.restore();

  enter(ctx, step(progress, 0, 0.3), { dy: 24 }, () => {
    write(ctx, data, {
      text: t('stories.minutes.kicker'),
      font: body(26, 800),
      max: 26,
      min: 18,
      maxLines: 1,
      top: 100,
      color: CREAM,
    });
  });
  drawFigure(ctx, data, progress);
  drawMonths(ctx, data, progress, spin(timeMs));
  enter(ctx, step(progress, 0.7, 1), {}, () => {
    write(ctx, data, {
      text: t('stories.minutes.rays'),
      font: body(17),
      max: 17,
      min: 14,
      maxLines: 1,
      top: 842,
      color: 'rgba(255, 240, 210, 0.75)',
    });
  });
  footer(ctx, data);
};
