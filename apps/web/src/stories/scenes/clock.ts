/** The day as a clock of 24 bars that spin into place like rays. */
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
  pop,
  rays,
  spin,
  step,
  write,
  CENTER,
  type SceneDraw,
} from './kit';

const CLOCK_Y = 418;
const INNER = 94;
const OUTER = 204;
const HOUR = Math.PI / 12;

function drawBars(ctx: CanvasRenderingContext2D, data: StoryData, progress: number): void {
  const most = Math.max(1, ...data.hours);
  const swept = easeOut(step(progress, 0.1, 0.8));
  ctx.save();
  ctx.translate(CENTER, CLOCK_Y);
  ctx.rotate((swept - 1) * Math.PI);
  data.hours.forEach((minutes, hour) => {
    const length = 8 + (minutes / most) * (OUTER - INNER - 8) * swept;
    ctx.save();
    ctx.rotate(hour * HOUR);
    ctx.fillStyle = 'rgba(255, 240, 210, 0.38)';
    ctx.beginPath();
    ctx.roundRect(-9, -OUTER, 18, OUTER - INNER, 7);
    ctx.fill();
    ctx.fillStyle = hour === data.favouriteHour ? CREAM : INK;
    ctx.beginPath();
    ctx.roundRect(-9, -INNER - length, 18, length, 7);
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();
}

function drawHourLabels(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = INK;
  ctx.font = body(17, 800);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const hour of [0, 6, 12, 18]) {
    const at = hour * HOUR - Math.PI / 2;
    const radius = OUTER + 22;
    ctx.fillText(String(hour), CENTER + Math.cos(at) * radius, CLOCK_Y + Math.sin(at) * radius);
  }
}

function drawHour(ctx: CanvasRenderingContext2D, data: StoryData, progress: number): void {
  pop(ctx, step(progress, 0.5, 0.85), { x: CENTER, y: CLOCK_Y }, () => {
    circle(ctx, CENTER, CLOCK_Y, INNER - 8, RUST);
    write(ctx, data, {
      text: `${data.favouriteHour}:00`,
      font: display(64),
      max: 64,
      min: 40,
      maxLines: 1,
      width: 150,
      top: CLOCK_Y - 35,
      color: CREAM,
    });
  });
}

function drawDay(ctx: CanvasRenderingContext2D, data: StoryData, progress: number): void {
  enter(ctx, step(progress, 0.65, 1), { dy: 40 }, () => {
    write(ctx, data, {
      text: t('stories.clock.day'),
      font: body(24, 800),
      max: 24,
      min: 18,
      maxLines: 1,
      top: 798,
      color: AMBER,
    });
    write(ctx, data, {
      text: data.favouriteDay.toLocaleUpperCase(),
      font: display(72),
      max: 72,
      min: 40,
      maxLines: 1,
      top: 832,
      color: CREAM,
    });
  });
}

export const drawClock: SceneDraw = (ctx, data, progress, timeMs) => {
  background(ctx, AMBER);
  rays(
    ctx,
    { x: CENTER, y: CLOCK_Y, radius: 800 },
    { count: 24, angle: spin(timeMs), color: 'rgba(247, 189, 98, 0.6)' },
  );
  ctx.save();
  ctx.translate(0, 20);
  drawHills(ctx);
  ctx.restore();

  enter(ctx, step(progress, 0, 0.3), { dy: 24 }, () => {
    write(ctx, data, {
      text: t('stories.clock.hour').toLocaleUpperCase(),
      font: display(40),
      max: 40,
      min: 28,
      maxLines: 1,
      top: 100,
      color: INK,
    });
  });
  drawBars(ctx, data, progress);
  drawHourLabels(ctx);
  drawHour(ctx, data, progress);
  drawDay(ctx, data, progress);
  footer(ctx, data);
};
