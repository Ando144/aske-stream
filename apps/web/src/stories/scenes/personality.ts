/** The way of listening: its emblem, its name and the figure that explains it. */
import { AMBER, CREAM, drawHills, INK } from '../../draw/canvas';
import { t } from '../../i18n';
import type { StoryData } from '../data';
import type { PersonalityKind } from '../personality';
import { drawEmblem } from './emblems';
import {
  background,
  body,
  circle,
  display,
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

const EMBLEM_Y = 340;

function drawBadge(
  ctx: CanvasRenderingContext2D,
  kind: PersonalityKind,
  progress: number,
  timeMs: number,
): void {
  pop(ctx, step(progress, 0.1, 0.65), { x: CENTER, y: EMBLEM_Y }, () => {
    circle(ctx, CENTER, EMBLEM_Y, 160, AMBER);
    circle(ctx, CENTER, EMBLEM_Y, 134, CREAM);
    ctx.save();
    ctx.translate(CENTER, EMBLEM_Y);
    drawEmblem(ctx, kind, spin(timeMs));
    ctx.restore();
  });
}

function drawVerdict(ctx: CanvasRenderingContext2D, data: StoryData, progress: number): void {
  const who = data.personality;
  if (!who) return;
  let end = 0;
  enter(ctx, step(progress, 0.45, 0.8), { dy: 40 }, () => {
    end = write(ctx, data, {
      text: who.name.toLocaleUpperCase(),
      font: display(92),
      max: 92,
      min: 44,
      maxLines: 2,
      height: 200,
      top: 544,
      color: AMBER,
    });
  });
  enter(ctx, step(progress, 0.65, 1), { dy: 24 }, () => {
    write(ctx, data, {
      text: who.reason,
      font: body(24),
      max: 24,
      min: 16,
      maxLines: 4,
      width: 430,
      height: 150,
      top: end + 16,
      lineHeight: 1.35,
      color: CREAM,
    });
  });
}

export const drawPersonality: SceneDraw = (ctx, data, progress, timeMs) => {
  background(ctx, INK);
  rays(
    ctx,
    { x: CENTER, y: EMBLEM_Y, radius: 900 },
    { count: 20, angle: spin(timeMs), color: 'rgba(196, 101, 15, 0.3)' },
  );
  ctx.save();
  ctx.translate(0, 130);
  drawHills(ctx);
  ctx.restore();
  const who = data.personality;
  if (!who) return;

  enter(ctx, step(progress, 0, 0.3), { dy: 24 }, () => {
    write(ctx, data, {
      text: t('stories.personality.kicker'),
      font: body(27, 800),
      max: 27,
      min: 18,
      maxLines: 1,
      top: 108,
      color: CREAM,
    });
  });
  drawBadge(ctx, who.kind, progress, timeMs);
  drawVerdict(ctx, data, progress);
  footer(ctx, data);
};
