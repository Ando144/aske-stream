import { describe, expect, it } from 'vitest';
import { drawLine } from '../src/draw/canvas';

/** Like a real canvas: the box of the font is counted from the current baseline. */
function fakeContext(textBaseline: CanvasTextBaseline) {
  const drawn: number[] = [];
  const ctx = {
    textBaseline,
    measureText: () =>
      ctx.textBaseline === 'alphabetic'
        ? { fontBoundingBoxAscent: 16, fontBoundingBoxDescent: 4 }
        : { fontBoundingBoxAscent: 10, fontBoundingBoxDescent: 10 },
    fillText: (_text: string, _x: number, y: number) => drawn.push(y),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, drawn };
}

describe('drawLine', () => {
  it('draws at the same height whatever baseline was left before', () => {
    const at = { x: 0, top: 100, lineHeight: 24 };
    const [after, clean] = [fakeContext('middle'), fakeContext('alphabetic')];
    drawLine(after.ctx, 'Aske Stream', at);
    drawLine(clean.ctx, '2026', at);
    expect(after.drawn).toEqual(clean.drawn);
  });
});
