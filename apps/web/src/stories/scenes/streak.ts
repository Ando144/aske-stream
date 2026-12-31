/** A path of dots over the hills that light up one after another. */
import { AMBER, CREAM, H, INK, RAY, RUST, W } from '../../draw/canvas';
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
  rays,
  spin,
  step,
  write,
  type SceneDraw,
} from './kit';

const MAX_DOTS = 30;
const SUN = { x: 418, y: 572 };
/** The path climbs in an S from the foot of the screen to the sun. */
const PATH: [number, number][] = [
  [54, 880],
  [640, 800],
  [-80, 660],
  [SUN.x, SUN.y],
];

/** Point of the cubic curve at `u` from 0 to 1. */
function along(u: number): [number, number] {
  const v = 1 - u;
  const weights = [v ** 3, 3 * v * v * u, 3 * v * u * u, u ** 3];
  let [x, y] = [0, 0];
  PATH.forEach(([px, py], i) => {
    x += px * (weights[i] ?? 0);
    y += py * (weights[i] ?? 0);
  });
  return [x, y];
}

function hill(ctx: CanvasRenderingContext2D, color: string, top: number, bend: number): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, top);
  ctx.bezierCurveTo(150, top - bend, 330, top + bend, W, top - bend / 2);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
}

function drawPath(ctx: CanvasRenderingContext2D, days: number, progress: number): void {
  const dots = Math.min(MAX_DOTS, days);
  const lit = step(progress, 0.2, 0.95) * dots;
  for (let i = 0; i < dots; i += 1) {
    const [x, y] = along(dots === 1 ? 1 : i / (dots - 1));
    const on = Math.min(1, Math.max(0, lit - i));
    circle(ctx, x, y, 7, 'rgba(255, 240, 210, 0.25)');
    if (on <= 0) continue;
    circle(ctx, x, y, 17 * on, 'rgba(255, 240, 210, 0.28)');
    circle(ctx, x, y, 9 * on, CREAM);
  }
}

function drawCount(ctx: CanvasRenderingContext2D, data: StoryData, progress: number): void {
  enter(ctx, step(progress, 0, 0.3), { dy: 24 }, () => {
    write(ctx, data, {
      text: t('stories.streak.kicker'),
      font: body(26, 800),
      max: 26,
      min: 18,
      maxLines: 1,
      top: 100,
      color: INK,
    });
  });
  const days = Math.max(1, Math.round(data.streakDays * easeOut(step(progress, 0.2, 0.95))));
  write(ctx, data, {
    text: String(days),
    font: display(220),
    max: 220,
    min: 120,
    maxLines: 1,
    top: 136,
    color: INK,
  });
  enter(ctx, step(progress, 0.2, 0.5), { dy: 20 }, () => {
    write(ctx, data, {
      text: t('stories.streak.label').toLocaleUpperCase(),
      font: display(34),
      max: 34,
      min: 22,
      maxLines: 2,
      top: 374,
      color: INK,
    });
  });
}

function drawBestMonth(ctx: CanvasRenderingContext2D, data: StoryData, progress: number): void {
  const { bestMonth } = data;
  if (bestMonth) {
    enter(ctx, step(progress, 0.6, 0.95), { dx: -60 }, () => {
      const at = { x: 36, width: 290, align: 'left' as const, maxLines: 1 };
      write(ctx, data, {
        ...at,
        text: t('stories.streak.bestMonth'),
        font: body(20, 800),
        max: 20,
        min: 15,
        top: 470,
        color: INK,
      });
      write(ctx, data, {
        ...at,
        text: bestMonth.name.toLocaleUpperCase(),
        font: display(52),
        max: 52,
        min: 30,
        top: 496,
        color: INK,
      });
    });
  }
}

export const drawStreak: SceneDraw = (ctx, data, progress, timeMs) => {
  background(ctx, AMBER);
  rays(ctx, { ...SUN, radius: 900 }, { count: 30, angle: spin(timeMs), color: RAY });
  circle(ctx, SUN.x, SUN.y, 70, CREAM);
  hill(ctx, RUST, 590, 55);
  hill(ctx, INK, 690, 70);

  drawCount(ctx, data, progress);
  drawBestMonth(ctx, data, progress);
  drawPath(ctx, data.streakDays, progress);
  footer(ctx, data);
};
