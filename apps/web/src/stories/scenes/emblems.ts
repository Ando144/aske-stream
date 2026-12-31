/** One emblem per way of listening, drawn around the origin inside a radius of 110. */
import { AMBER, CREAM, INK, RUST } from '../../draw/canvas';
import type { PersonalityKind } from '../personality';
import { circle, rays } from './kit';

type Emblem = (ctx: CanvasRenderingContext2D, turn: number) => void;

function shape(ctx: CanvasRenderingContext2D, color: string, points: [number, number][]): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

/** A compass whose needle looks around. */
const explorer: Emblem = (ctx, turn) => {
  for (let i = 0; i < 16; i += 1) {
    const at = (i * Math.PI) / 8;
    circle(ctx, Math.cos(at) * 92, Math.sin(at) * 92, i % 4 ? 3.5 : 8, INK);
  }
  ctx.rotate(0.6 + Math.sin(turn * 14) * 0.35);
  shape(ctx, RUST, [
    [0, -78],
    [22, 0],
    [-22, 0],
  ]);
  shape(ctx, INK, [
    [0, 78],
    [22, 0],
    [-22, 0],
  ]);
  circle(ctx, 0, 0, 10, CREAM);
};

/** A heart that beats. */
const loyal: Emblem = (ctx, turn) => {
  const beat = 1 + Math.max(0, Math.sin(turn * 60)) * 0.06;
  ctx.scale(beat, beat);
  ctx.fillStyle = RUST;
  ctx.beginPath();
  ctx.moveTo(0, 74);
  ctx.bezierCurveTo(-110, 6, -92, -78, -44, -74);
  ctx.bezierCurveTo(-18, -72, -4, -52, 0, -38);
  ctx.bezierCurveTo(4, -52, 18, -72, 44, -74);
  ctx.bezierCurveTo(92, -78, 110, 6, 0, 74);
  ctx.fill();
};

/** An owl's face, which blinks. */
const owl: Emblem = (ctx, turn) => {
  shape(ctx, INK, [
    [-86, -88],
    [-24, -52],
    [-78, -20],
  ]);
  shape(ctx, INK, [
    [86, -88],
    [24, -52],
    [78, -20],
  ]);
  circle(ctx, 0, 4, 84, INK);
  const open = (turn * 20) % 7 > 6.8 ? 0.12 : 1;
  for (const x of [-34, 34]) {
    ctx.save();
    ctx.translate(x, -10);
    ctx.scale(1, open);
    circle(ctx, 0, 0, 31, CREAM);
    circle(ctx, 0, 0, 14, INK);
    circle(ctx, 5, -5, 4, CREAM);
    ctx.restore();
  }
  shape(ctx, AMBER, [
    [-14, 24],
    [14, 24],
    [0, 52],
  ]);
};

/** The sun peeping over the horizon. */
const early: Emblem = (ctx, turn) => {
  ctx.save();
  ctx.beginPath();
  ctx.rect(-130, -130, 260, 164);
  ctx.clip();
  rays(ctx, { x: 0, y: 34, radius: 112 }, { count: 18, angle: turn * 2, color: RUST });
  circle(ctx, 0, 34, 66, CREAM);
  circle(ctx, 0, 34, 50, AMBER);
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.fillRect(-100, 34, 200, 14);
  ctx.fillRect(-64, 62, 128, 10);
};

/** A week with the last two days lit. */
const weekend: Emblem = (ctx, turn) => {
  const lift = Math.sin(turn * 30) * 4;
  for (let day = 0; day < 7; day += 1) {
    const party = day > 4;
    const height = party ? 128 : 56;
    ctx.fillStyle = party ? RUST : INK;
    ctx.beginPath();
    const x = -95 + day * 28;
    ctx.roundRect(x, 64 - height + (party ? (day === 5 ? lift : -lift) : 0), 21, height, 8);
    ctx.fill();
  }
};

/** Different shapes going round each other. */
const eclectic: Emblem = (ctx, turn) => {
  circle(ctx, 0, 0, 28, INK);
  ctx.rotate(turn * 4);
  for (let i = 0; i < 6; i += 1) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.translate(72, 0);
    const color = i % 2 ? INK : RUST;
    if (i % 3 === 0) circle(ctx, 0, 0, 22, color);
    else if (i % 3 === 1)
      shape(ctx, color, [
        [-20, 18],
        [20, 18],
        [0, -22],
      ]);
    else
      shape(ctx, color, [
        [-18, -18],
        [18, -18],
        [18, 18],
        [-18, 18],
      ]);
    ctx.restore();
  }
};

/** Even waves, one after another. */
const steady: Emblem = (ctx, turn) => {
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  [-48, 0, 48].forEach((y, row) => {
    ctx.strokeStyle = row === 1 ? RUST : INK;
    ctx.beginPath();
    for (let x = -88; x <= 88; x += 4) {
      const at = y + Math.sin((x / 88) * Math.PI * 2 + turn * 30) * 14;
      if (x === -88) ctx.moveTo(x, at);
      else ctx.lineTo(x, at);
    }
    ctx.stroke();
  });
};

const EMBLEMS: Record<PersonalityKind, Emblem> = {
  explorer,
  loyal,
  owl,
  early,
  weekend,
  eclectic,
  steady,
};

export function drawEmblem(
  ctx: CanvasRenderingContext2D,
  kind: PersonalityKind,
  turn: number,
): void {
  ctx.save();
  EMBLEMS[kind](ctx, turn);
  ctx.restore();
}
