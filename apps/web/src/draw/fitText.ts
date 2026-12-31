export const LINE_HEIGHT = 1.08;

export interface TextBox {
  width: number;
  height: number;
  max: number;
  min: number;
  maxLines: number;
}

export interface FittedText {
  lines: string[];
  size: number;
}

/** Changes only the size of the font already set on the context, so the family is the caller's. */
function setSize(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.font = ctx.font.replace(/[\d.]+px/, `${size}px`);
}

/** Greedy word wrap at the current font; a word wider than the box stays alone on its line. */
function wrap(ctx: CanvasRenderingContext2D, words: string[], width: number): string[] {
  const lines: string[] = [];
  for (const word of words) {
    const last = lines.at(-1);
    if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= width) {
      lines[lines.length - 1] = `${last} ${word}`;
    } else {
      lines.push(word);
    }
  }
  return lines;
}

/** The text as it is if it fits, otherwise cut with an ellipsis. */
export function ellipsize(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
  cut = false,
): string {
  if (!cut && ctx.measureText(text).width <= width) return text;
  const letters = [...text];
  const short = () => `${letters.join('').trimEnd()}…`;
  while (letters.length > 1 && ctx.measureText(short()).width > width) letters.pop();
  return short();
}

/** At the smallest size: keep the lines that fit and mark what was left out. */
function truncate(ctx: CanvasRenderingContext2D, lines: string[], box: TextBox): string[] {
  const room = Math.floor(box.height / (box.min * LINE_HEIGHT));
  const kept = lines.slice(0, Math.max(0, Math.min(box.maxLines, room)));
  const dropped = kept.length < lines.length;
  return kept.map((line, i) => ellipsize(ctx, line, box.width, dropped && i === kept.length - 1));
}

/**
 * Largest size between min and max that fits `text` in the box, in 1 to `maxLines` lines.
 * Set `ctx.font` with the wanted weight and family first; it is left at the returned size.
 */
export function fitText(ctx: CanvasRenderingContext2D, text: string, box: TextBox): FittedText {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    setSize(ctx, box.max);
    return { lines: [], size: box.max };
  }
  for (let size = box.max; size >= box.min; size -= 1) {
    setSize(ctx, size);
    const lines = wrap(ctx, words, box.width);
    const fits =
      lines.length <= box.maxLines &&
      lines.length * size * LINE_HEIGHT <= box.height &&
      lines.every((line) => ctx.measureText(line).width <= box.width);
    if (fits) return { lines, size };
  }
  setSize(ctx, box.min);
  return { lines: truncate(ctx, wrap(ctx, words, box.width), box), size: box.min };
}
