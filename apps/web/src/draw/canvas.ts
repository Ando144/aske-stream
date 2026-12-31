/** Shared drawing for the monthly poster and the yearly stories, in logical units. */
export { fitText } from './fitText';

/** Logical size; exported at scale 2 (1080 × 1920). */
export const W = 540;
export const H = 960;
const EXPORT_SCALE = 2;

export const INK = '#2a1702',
  AMBER = '#f2a93b',
  RAY = '#f7bd62',
  CREAM = '#fff0d2',
  RUST = '#c4650f';

export const DISPLAY_FONT = 'Anton, Impact, sans-serif';
export const TEXT_FONT = "'Manrope Variable', system-ui, sans-serif";

/** Both subsets of each font are asked for: a sample without ł or ő would only load latin. */
const FONT_SAMPLE = 'AaÑñŁłŐő';

export async function loadPosterFonts(): Promise<void> {
  const fonts = ["400 40px 'Anton'", "700 18px 'Manrope Variable'", "800 18px 'Manrope Variable'"];
  try {
    await Promise.all(fonts.map((font) => document.fonts.load(font, FONT_SAMPLE)));
  } catch (err) {
    // The picture can still be drawn, with the fonts of the system.
    console.error('Could not load the poster fonts', err);
  }
}

/**
 * Writes one line as CSS would inside a box of `lineHeight` starting at `top`.
 * Font, colour and alignment are the ones already set on the context.
 */
export function drawLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  at: { x: number; top: number; lineHeight: number; maxWidth?: number },
): void {
  // Before measuring: the box of the font is counted from the baseline.
  ctx.textBaseline = 'alphabetic';
  const metrics = ctx.measureText(text);
  const ascent = metrics.fontBoundingBoxAscent ?? at.lineHeight * 0.7;
  const descent = metrics.fontBoundingBoxDescent ?? at.lineHeight * 0.2;
  const baseline = at.top + at.lineHeight / 2 + (ascent - descent) / 2;
  ctx.fillText(text, at.x, baseline, at.maxWidth);
}

const SUN_X = 270;
const RAY_Y = 690;
const RAY_RADIUS = 900;
const RAY_WIDTH = Math.PI / 30; // 6°
const RAY_STEP = Math.PI / 15; // 12°
const RAY_COUNT = 30; // the whole circle, so turning them never leaves a gap

/** Only the rays above the horizon are seen. `angle` in radians turns them. */
export function drawSunburst(ctx: CanvasRenderingContext2D, angle = 0): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, RAY_Y);
  ctx.clip();
  ctx.fillStyle = RAY;
  ctx.beginPath();
  for (let i = 0; i < RAY_COUNT; i += 1) {
    const from = angle - i * RAY_STEP;
    ctx.moveTo(SUN_X, RAY_Y);
    for (const edge of [from, from - RAY_WIDTH]) {
      ctx.lineTo(SUN_X + RAY_RADIUS * Math.cos(edge), RAY_Y + RAY_RADIUS * Math.sin(edge));
    }
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

export function drawSun(ctx: CanvasRenderingContext2D, y = 705): void {
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.arc(SUN_X, y, 128, 0, Math.PI * 2);
  ctx.fill();
}

type Curve = [number, number, number, number, number, number];

function drawHill(
  ctx: CanvasRenderingContext2D,
  color: string,
  start: number,
  curves: Curve[],
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, start);
  for (const curve of curves) ctx.bezierCurveTo(...curve);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
}

export function drawHills(ctx: CanvasRenderingContext2D): void {
  drawHill(ctx, RUST, 700, [
    [90, 640, 170, 655, 260, 700],
    [350, 745, 440, 660, 540, 690],
  ]);
  drawHill(ctx, INK, 765, [
    [120, 715, 210, 780, 320, 760],
    [420, 742, 480, 720, 540, 745],
  ]);
}

export async function toPng(draw: (ctx: CanvasRenderingContext2D) => void): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W * EXPORT_SCALE;
  canvas.height = H * EXPORT_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas_unavailable');
  ctx.scale(EXPORT_SCALE, EXPORT_SCALE);
  draw(ctx);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('canvas_export_failed'))),
      'image/png',
    );
  });
}
