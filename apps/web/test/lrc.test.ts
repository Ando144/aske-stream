import { describe, expect, it } from 'vitest';
import { lineAt, parseLrc } from '../src/lyrics/lrc';

describe('parseLrc', () => {
  it('parses 2 and 3 decimal stamps and no decimals', () => {
    const l = parseLrc('[00:01.50]a\n[00:02.123]b\n[01:03]c\n[00:04.5]d');
    expect(l.map((x) => x.timeMs)).toEqual([1500, 2123, 63000, 4500].sort((a, b) => a - b));
    expect(l[0]).toEqual({ timeMs: 1500, text: 'a' });
  });
  it('handles several stamps per line and sorts', () => {
    const l = parseLrc('[00:10.00][01:20.00]hola\n[00:05.00]antes');
    expect(l).toEqual([
      { timeMs: 5000, text: 'antes' },
      { timeMs: 10000, text: 'hola' },
      { timeMs: 80000, text: 'hola' },
    ]);
  });
  it('ignores metadata and lines without stamp', () => {
    const l = parseLrc('[ar:X]\n[ti:Y]\n[length:03:00]\nsin marca\n[00:01.00]ok');
    expect(l).toEqual([{ timeMs: 1000, text: 'ok' }]);
  });
  it('applies offset, never below 0', () => {
    const l = parseLrc('[offset:+500]\n[00:00.20]a\n[00:02.00]b');
    expect(l).toEqual([
      { timeMs: 0, text: 'a' },
      { timeMs: 1500, text: 'b' },
    ]);
    expect(parseLrc('[offset:-500]\n[00:01.00]a')[0]?.timeMs).toBe(1500);
  });
  it('keeps empty lines as pauses and trims', () => {
    expect(parseLrc('[00:01.00]  hi  \n[00:02.00]')).toEqual([
      { timeMs: 1000, text: 'hi' },
      { timeMs: 2000, text: '' },
    ]);
  });
});

describe('lineAt', () => {
  const lines = [
    { timeMs: 1000, text: 'a' },
    { timeMs: 2000, text: 'b' },
    { timeMs: 3000, text: 'c' },
  ];
  it('returns -1 before the first line', () => expect(lineAt(lines, 999)).toBe(-1));
  it('matches exact stamps', () => expect(lineAt(lines, 2000)).toBe(1));
  it('picks between stamps', () => expect(lineAt(lines, 2500)).toBe(1));
  it('picks last after the end', () => expect(lineAt(lines, 99999)).toBe(2));
  it('handles empty', () => expect(lineAt([], 5)).toBe(-1));
});
