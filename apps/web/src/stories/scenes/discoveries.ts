/** What was new, with sprouts growing on the hills. */
import { AMBER, CREAM, drawHills, INK, RUST } from '../../draw/canvas';
import { t } from '../../i18n';
import type { StoryData } from '../data';
import {
  background,
  body,
  circle,
  display,
  easeBack,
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

interface Sprout {
  x: number;
  foot: number;
  height: number;
  lean: number;
}

const SPROUTS: Sprout[] = [
  { x: 56, foot: 815, height: 110, lean: -12 },
  { x: 132, foot: 798, height: 70, lean: 10 },
  { x: 208, foot: 812, height: 130, lean: 14 },
  { x: 300, foot: 845, height: 92, lean: -10 },
  { x: 388, foot: 835, height: 150, lean: 16 },
  { x: 480, foot: 818, height: 104, lean: -14 },
];

function leaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  side: number,
  size: number,
): void {
  ctx.beginPath();
  ctx.ellipse(x + side * size, y - size * 0.45, size, size * 0.48, side * -0.45, 0, Math.PI * 2);
  ctx.fill();
}

function drawSprout(
  ctx: CanvasRenderingContext2D,
  { x, foot, height, lean }: Sprout,
  grown: number,
  sway: number,
): void {
  if (grown <= 0) return;
  const tall = height * easeOut(grown);
  const [tipX, tipY] = [x + (lean + sway) * grown, foot - tall];
  ctx.strokeStyle = RUST;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, foot);
  ctx.quadraticCurveTo(x - lean, foot - tall * 0.6, tipX, tipY);
  ctx.stroke();
  ctx.fillStyle = RUST;
  const open = Math.max(0, easeBack(step(grown, 0.45, 1)));
  leaf(ctx, x - lean * 0.45, foot - tall * 0.42, -1, 19 * open);
  leaf(ctx, x - lean * 0.3, foot - tall * 0.66, 1, 17 * open);
  circle(ctx, tipX, tipY, 17 * open, CREAM);
  circle(ctx, tipX, tipY, 7 * open, RUST);
}

const LINE = { maxLines: 1, color: INK };

function drawCount(ctx: CanvasRenderingContext2D, data: StoryData, progress: number): void {
  const found = data.discoveries;
  if (!found) return;
  enter(ctx, step(progress, 0, 0.3), { dy: 24 }, () => {
    write(ctx, data, {
      ...LINE,
      text: t('stories.discoveries.kicker'),
      font: body(27, 800),
      max: 27,
      min: 18,
      top: 100,
    });
  });
  pop(ctx, step(progress, 0.1, 0.55), { x: CENTER, y: 244 }, () => {
    write(ctx, data, {
      ...LINE,
      text: data.format.format(found.count),
      font: display(190),
      max: 190,
      min: 100,
      top: 138,
    });
  });
  enter(ctx, step(progress, 0.35, 0.65), { dy: 20 }, () => {
    const end = write(ctx, data, {
      ...LINE,
      text: found.label.toLocaleUpperCase(),
      font: display(48),
      max: 48,
      min: 28,
      top: 346,
    });
    if (found.extra) {
      write(ctx, data, {
        ...LINE,
        text: found.extra,
        font: body(22),
        max: 22,
        min: 16,
        top: end + 10,
      });
    }
  });
}

function drawNewArtist(ctx: CanvasRenderingContext2D, data: StoryData, progress: number): void {
  const found = data.discoveries;
  if (!found) return;
  const { topArtist } = found;
  if (topArtist) {
    enter(ctx, step(progress, 0.6, 0.95), { dy: 30 }, () => {
      write(ctx, data, {
        ...LINE,
        text: t('stories.discoveries.top'),
        font: body(19, 800),
        max: 19,
        min: 15,
        top: 474,
        color: RUST,
      });
      write(ctx, data, {
        text: topArtist.toLocaleUpperCase(),
        font: display(60),
        max: 60,
        min: 26,
        maxLines: 3,
        height: 130,
        top: 506,
        color: INK,
      });
    });
  }
}

export const drawDiscoveries: SceneDraw = (ctx, data, progress, timeMs) => {
  background(ctx, AMBER);
  const found = data.discoveries;
  if (!found) return;
  const sway = Math.sin(spin(timeMs) * 24) * 5;
  SPROUTS.forEach((sprout, i) => {
    const grown = step(progress, 0.15 + ((i * 5) % 6) * 0.08, 0.65 + ((i * 5) % 6) * 0.07);
    drawSprout(ctx, sprout, grown, i % 2 ? sway : -sway);
  });
  ctx.save();
  ctx.translate(0, 100);
  drawHills(ctx);
  ctx.restore();

  drawCount(ctx, data, progress);
  drawNewArtist(ctx, data, progress);
  footer(ctx, data);
};
