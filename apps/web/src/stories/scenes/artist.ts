/** The artist's name, huge, line by line; below, their record turning. */
import { CREAM, drawLine, INK, RUST } from '../../draw/canvas';
import { LINE_HEIGHT } from '../../draw/fitText';
import { t } from '../../i18n';
import { artistKey, type StoryData } from '../data';
import {
  background,
  body,
  circle,
  cover,
  display,
  easeOut,
  enter,
  fit,
  footer,
  rays,
  spin,
  step,
  write,
  CENTER,
  type SceneDraw,
} from './kit';

const RECORD_Y = 722;
const RECORD_RADIUS = 168;
const LABEL_RADIUS = 82;
const NAME_TOP = 160;
const NAME_HEIGHT = 290;

function drawRecord(
  ctx: CanvasRenderingContext2D,
  data: StoryData,
  name: string,
  turn: number,
): void {
  ctx.save();
  ctx.translate(CENTER, RECORD_Y);
  circle(ctx, 0, 0, RECORD_RADIUS + 8, 'rgba(42, 23, 2, 0.25)');
  circle(ctx, 0, 0, RECORD_RADIUS, INK);
  ctx.rotate(turn);
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.16)';
  ctx.lineWidth = 1.5;
  for (let radius = LABEL_RADIUS + 14; radius < RECORD_RADIUS - 6; radius += 12) {
    for (const start of [0, Math.PI]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, start, start + Math.PI * 0.72);
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.arc(0, 0, LABEL_RADIUS, 0, Math.PI * 2);
  ctx.clip();
  const size = LABEL_RADIUS * 2;
  cover(ctx, data, { key: artistKey(name), x: -LABEL_RADIUS, y: -LABEL_RADIUS, size });
  ctx.restore();
  circle(ctx, CENTER, RECORD_Y, 9, CREAM);
}

/** Lines come in from one side and the other. */
function drawName(
  ctx: CanvasRenderingContext2D,
  data: StoryData,
  name: string,
  progress: number,
): void {
  const { lines, size } = fit(ctx, data, {
    text: name.toLocaleUpperCase(),
    font: display(190),
    max: 190,
    min: 38,
    maxLines: 4,
    height: NAME_HEIGHT,
  });
  const lineHeight = size * LINE_HEIGHT;
  const top = NAME_TOP + (NAME_HEIGHT - lines.length * lineHeight) / 2;
  ctx.fillStyle = CREAM;
  ctx.textAlign = 'center';
  lines.forEach((line, i) => {
    const amount = step(progress, 0.15 + i * 0.12, 0.55 + i * 0.12);
    enter(ctx, amount, { dx: i % 2 ? 420 : -420 }, () =>
      drawLine(ctx, line, { x: CENTER, top: top + i * lineHeight, lineHeight }),
    );
  });
}

export const drawArtist: SceneDraw = (ctx, data, progress, timeMs) => {
  background(ctx, RUST);
  rays(
    ctx,
    { x: CENTER, y: RECORD_Y, radius: 1000 },
    { count: 24, angle: -spin(timeMs), color: 'rgba(242, 169, 59, 0.22)' },
  );
  const { artist } = data;
  if (!artist) return;
  enter(ctx, step(progress, 0, 0.3), { dy: 24 }, () => {
    write(ctx, data, {
      text: t('stories.artist.kicker'),
      font: body(26, 800),
      max: 26,
      min: 18,
      maxLines: 1,
      top: 108,
      color: CREAM,
    });
  });
  drawName(ctx, data, artist.name, progress);
  enter(ctx, step(progress, 0.6, 0.9), { dy: 20 }, () => {
    write(ctx, data, {
      text: `${artist.plays} · ${artist.minutes}`,
      font: body(23, 800),
      max: 23,
      min: 17,
      maxLines: 1,
      top: 478,
      color: CREAM,
    });
  });
  const rise = easeOut(step(progress, 0.25, 0.85));
  ctx.save();
  ctx.translate(0, (1 - rise) * 440);
  drawRecord(ctx, data, artist.name, timeMs / 1400 + (1 - rise) * 3);
  ctx.restore();
  footer(ctx, data);
};
