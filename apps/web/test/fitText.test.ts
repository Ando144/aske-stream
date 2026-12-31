import { describe, expect, it } from 'vitest';
import { fitText, LINE_HEIGHT } from '../src/draw/fitText';

/** Every letter is half as wide as the font is tall. */
const fakeCtx = () => {
  const ctx = {
    font: '400 10px Anton, sans-serif',
    measureText(text: string) {
      const size = Number(/([\d.]+)px/.exec(ctx.font)?.[1]);
      return { width: [...text].length * size * 0.5 };
    },
  };
  return ctx as unknown as CanvasRenderingContext2D;
};

const box = { width: 476, height: 310, max: 142, min: 56, maxLines: 3 };

function expectInside(text: string, custom = box) {
  const ctx = fakeCtx();
  const fitted = fitText(ctx, text, custom);
  expect(fitted.size).toBeGreaterThanOrEqual(custom.min);
  expect(fitted.size).toBeLessThanOrEqual(custom.max);
  expect(fitted.lines.length).toBeLessThanOrEqual(custom.maxLines);
  expect(fitted.lines.length * fitted.size * LINE_HEIGHT).toBeLessThanOrEqual(custom.height);
  ctx.font = `400 ${fitted.size}px Anton`;
  for (const line of fitted.lines) {
    expect(ctx.measureText(line).width).toBeLessThanOrEqual(custom.width);
  }
  return fitted;
}

describe('fitText', () => {
  it('draws a short name at the largest size', () => {
    expect(expectInside('Luna')).toEqual({ lines: ['Luna'], size: 142 });
  });

  it('splits two words into two lines before shrinking', () => {
    expect(expectInside('LUNAS BRAVA')).toEqual({ lines: ['LUNAS', 'BRAVA'], size: 142 });
  });

  it('shrinks a 60 letter name to fit in three lines', () => {
    const name = 'La muy ilustre orquesta sinfonica de los vientos del nortee';
    const fitted = expectInside(name);
    expect(fitted.lines.length).toBeGreaterThan(1);
  });

  it('cuts with an ellipsis what does not fit even at the smallest size', () => {
    const fitted = expectInside('palabra '.repeat(30).trim());
    expect(fitted.size).toBe(56);
    expect(fitted.lines).toHaveLength(3);
    expect(fitted.lines[2]).toMatch(/…$/);
  });

  it('cuts a single huge word', () => {
    const fitted = expectInside('x'.repeat(200));
    expect(fitted.size).toBe(56);
    expect(fitted.lines).toHaveLength(1);
    expect(fitted.lines[0]).toMatch(/…$/);
  });

  it('returns no lines for an empty text', () => {
    expect(expectInside('   ')).toEqual({ lines: [], size: 142 });
  });

  it('never draws more lines than the height holds', () => {
    expectInside('uno dos tres cuatro cinco seis siete', { ...box, height: 70 });
  });

  it('keeps the font family of the context', () => {
    const ctx = fakeCtx();
    fitText(ctx, 'Luna', box);
    expect(ctx.font).toBe('400 142px Anton, sans-serif');
  });
});
