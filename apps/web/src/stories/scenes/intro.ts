/** The sun comes up behind the hills and the year appears over it. */
import { AMBER, drawHills, drawSun, drawSunburst, INK } from '../../draw/canvas';
import { t } from '../../i18n';
import type { StoryData } from '../data';
import {
  background,
  body,
  display,
  easeOut,
  enter,
  footer,
  pop,
  spin,
  step,
  write,
  CENTER,
  type SceneDraw,
} from './kit';

function drawWords(ctx: CanvasRenderingContext2D, data: StoryData, progress: number): void {
  enter(ctx, step(progress, 0.2, 0.55), { dy: 30 }, () => {
    write(ctx, data, {
      text: t('stories.intro.kicker').toLocaleUpperCase(),
      font: display(64),
      max: 64,
      min: 34,
      maxLines: 1,
      top: 130,
      color: INK,
    });
  });
  pop(ctx, step(progress, 0.35, 0.8), { x: CENTER, y: 345 }, () => {
    write(ctx, data, {
      text: String(data.year),
      font: display(232),
      max: 232,
      min: 120,
      maxLines: 1,
      top: 222,
      color: INK,
    });
  });
  enter(ctx, step(progress, 0.65, 1), { dy: 24 }, () => {
    write(ctx, data, {
      text: data.sinceNote ?? t('stories.intro.sub'),
      font: body(25, 800),
      max: 25,
      min: 18,
      maxLines: 3,
      width: data.sinceNote ? 450 : 390,
      top: 468,
      lineHeight: 1.3,
      color: INK,
    });
  });
}

export const drawIntro: SceneDraw = (ctx, data, progress, timeMs) => {
  background(ctx, AMBER);
  const rise = easeOut(step(progress, 0, 0.75));
  ctx.save();
  ctx.globalAlpha = rise;
  drawSunburst(ctx, spin(timeMs));
  ctx.restore();
  drawSun(ctx, 880 - rise * 190);
  drawHills(ctx);

  drawWords(ctx, data, progress);
  footer(ctx, data);
};
