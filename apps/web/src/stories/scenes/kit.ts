/** Shared pieces of the scenes: timing, text that always fits, rays and covers. */
import { CREAM, DISPLAY_FONT, drawLine, fitText, H, INK, TEXT_FONT, W } from '../../draw/canvas';
import { LINE_HEIGHT, type FittedText } from '../../draw/fitText';
import { artColors } from '../../lib/generatedArt';
import type { StoryData } from '../data';

export type SceneDraw = (
  ctx: CanvasRenderingContext2D,
  data: StoryData,
  progress: number,
  timeMs: number,
) => void;

export const CENTER = W / 2;
export const SIDE = 32;
export const TEXT_WIDTH = W - SIDE * 2;

const clamp = (v: number): number => Math.min(1, Math.max(0, v));
/** How far a part is when it enters between `from` and `to` of the whole entrance. */
export const step = (progress: number, from: number, to: number): number =>
  clamp((progress - from) / (to - from));
export const easeOut = (v: number): number => 1 - (1 - v) ** 3;
/** Goes a bit past the end and comes back. */
export const easeBack = (v: number): number => 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2;
/** Radians the background has turned: one full turn every few minutes. */
export const spin = (timeMs: number): number => (timeMs / 1000) * 0.05;

export const display = (size: number): string => `400 ${size}px ${DISPLAY_FONT}`;
export const body = (size: number, weight = 700): string => `${weight} ${size}px ${TEXT_FONT}`;

/** Draws what `draw` draws, fading in while it comes from `dx`, `dy` away. */
export function enter(
  ctx: CanvasRenderingContext2D,
  amount: number,
  from: { dx?: number; dy?: number },
  draw: () => void,
): void {
  if (amount <= 0) return;
  const left = 1 - easeOut(amount);
  ctx.save();
  ctx.globalAlpha *= amount;
  ctx.translate((from.dx ?? 0) * left, (from.dy ?? 0) * left);
  draw();
  ctx.restore();
}

/** Same, but growing from the point `x`, `y`. */
export function pop(
  ctx: CanvasRenderingContext2D,
  amount: number,
  at: { x: number; y: number },
  draw: () => void,
): void {
  if (amount <= 0) return;
  const scale = Math.max(0, easeBack(amount));
  ctx.save();
  ctx.globalAlpha *= clamp(amount * 2);
  ctx.translate(at.x, at.y);
  ctx.scale(scale, scale);
  ctx.translate(-at.x, -at.y);
  draw();
  ctx.restore();
}

/** Fitting measures the text many times: once per story is enough. */
const layouts = new WeakMap<StoryData, Map<string, FittedText>>();
/** Call it once the fonts are loaded: the sizes worked out before are not valid. */
export const forgetLayouts = (data: StoryData): void => void layouts.delete(data);

export interface TextSpec {
  text: string;
  /** Font at its largest size. */
  font: string;
  max: number;
  min: number;
  maxLines: number;
  width?: number;
  height?: number;
}

/** A word too long for a line even at the smallest size is split, so nothing is lost. */
function splitLongWords(text: string): string {
  return text.replace(/[^\s]{14}(?=[^\s]{3})/g, '$&- ');
}

export function fit(ctx: CanvasRenderingContext2D, data: StoryData, spec: TextSpec): FittedText {
  const box = {
    width: spec.width ?? TEXT_WIDTH,
    height: spec.height ?? spec.max * LINE_HEIGHT * spec.maxLines,
    max: spec.max,
    min: spec.min,
    maxLines: spec.maxLines,
  };
  const key = JSON.stringify([spec.text, spec.font, box]);
  let cache = layouts.get(data);
  if (!cache) layouts.set(data, (cache = new Map()));
  let fitted = cache.get(key);
  if (!fitted) {
    ctx.font = spec.font;
    fitted = fitText(ctx, spec.text, box);
    if (!spec.text.includes('…') && fitted.lines.some((line) => line.endsWith('…'))) {
      const split = fitText(ctx, splitLongWords(spec.text), box);
      // Two halves of a word that ended up on the same line are joined again.
      fitted = { ...split, lines: split.lines.map((line) => line.replace(/(\S)- /g, '$1')) };
    }
    cache.set(key, fitted);
  }
  ctx.font = spec.font.replace(/[\d.]+px/, `${fitted.size}px`);
  return fitted;
}

export interface Placed extends TextSpec {
  top: number;
  color: string;
  x?: number;
  align?: CanvasTextAlign;
  lineHeight?: number;
}

/** Writes a text that fits and returns where it ends. */
export function write(ctx: CanvasRenderingContext2D, data: StoryData, spec: Placed): number {
  const { lines, size } = fit(ctx, data, spec);
  const lineHeight = size * (spec.lineHeight ?? LINE_HEIGHT);
  ctx.fillStyle = spec.color;
  ctx.textAlign = spec.align ?? 'center';
  lines.forEach((line, i) =>
    drawLine(ctx, line, { x: spec.x ?? CENTER, top: spec.top + i * lineHeight, lineHeight }),
  );
  return spec.top + lines.length * lineHeight;
}

export function background(ctx: CanvasRenderingContext2D, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
}

export function circle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, radius), 0, Math.PI * 2);
  ctx.fill();
}

/** `count` rays all around a point, turned by `angle`. */
export function rays(
  ctx: CanvasRenderingContext2D,
  at: { x: number; y: number; radius: number },
  { count, angle, color }: { count: number; angle: number; color: string },
): void {
  const stepAngle = (Math.PI * 2) / count;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < count; i += 1) {
    ctx.moveTo(at.x, at.y);
    ctx.arc(at.x, at.y, at.radius, angle + i * stepAngle, angle + (i + 0.5) * stepAngle);
    ctx.closePath();
  }
  ctx.fill();
}

/** The signature at the foot of every scene, clear of the controls at the top. */
export function footer(ctx: CanvasRenderingContext2D, data: StoryData, color = CREAM): void {
  ctx.fillStyle = color;
  ctx.font = body(17, 800);
  ctx.textAlign = 'left';
  drawLine(ctx, data.brand, { x: SIDE, top: 918, lineHeight: 24 });
  ctx.textAlign = 'right';
  drawLine(ctx, String(data.year), { x: W - SIDE, top: 918, lineHeight: 24 });
}

function note(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const u = size / 96;
  ctx.beginPath();
  ctx.arc(x + 40 * u, y + 66 * u, 13 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x + 47 * u, y + 24 * u, 6 * u, 42 * u);
  ctx.beginPath();
  ctx.moveTo(x + 53 * u, y + 24 * u);
  ctx.lineTo(x + 72 * u, y + 38 * u);
  ctx.lineTo(x + 72 * u, y + 50 * u);
  ctx.lineTo(x + 53 * u, y + 38 * u);
  ctx.closePath();
  ctx.fill();
}

/** A square picture: the cover cropped, or the amber drawing when there is none. */
export function cover(
  ctx: CanvasRenderingContext2D,
  data: StoryData,
  { key, x, y, size }: { key: string; x: number; y: number; size: number },
): void {
  const art = data.covers.get(key);
  if (art) {
    const side = Math.min(art.width, art.height);
    const [sx, sy] = [(art.width - side) / 2, (art.height - side) / 2];
    ctx.drawImage(art.image, sx, sy, side, side, x, y, size, size);
    return;
  }
  const { from, to } = artColors(key);
  const gradient = ctx.createLinearGradient(x, y, x + size, y + size);
  gradient.addColorStop(0, from);
  gradient.addColorStop(1, to);
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = INK;
  note(ctx, x, y, size);
}
