export interface LrcLine {
  timeMs: number;
  text: string;
}

const STAMP = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
const LEADING_STAMPS = /^(?:\s*\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\])+/;
const OFFSET = /^\s*\[offset:\s*([+-]?\d+)\s*\]\s*$/i;

function stampToMs(min: string, sec: string, frac: string | undefined): number {
  const fraction = frac ? Number(frac.padEnd(3, '0')) : 0;
  return Number(min) * 60000 + Number(sec) * 1000 + fraction;
}

function readOffset(rawLines: string[]): number {
  for (const raw of rawLines) {
    const m = OFFSET.exec(raw);
    if (m) return Number(m[1]);
  }
  return 0;
}

function parseLine(raw: string, offset: number): LrcLine[] {
  const head = LEADING_STAMPS.exec(raw);
  if (!head) return [];
  const text = raw.slice(head[0].length).trim();
  return [...head[0].matchAll(STAMP)].map((m) => ({
    timeMs: Math.max(0, stampToMs(m[1]!, m[2]!, m[3]) - offset),
    text,
  }));
}

export function parseLrc(text: string): LrcLine[] {
  const rawLines = text.split(/\r?\n/);
  const offset = readOffset(rawLines);
  const lines = rawLines.flatMap((raw) => parseLine(raw, offset));
  // Array.prototype.sort is stable, so equal stamps keep file order.
  return lines.sort((a, b) => a.timeMs - b.timeMs);
}

export function lineAt(lines: readonly LrcLine[], ms: number): number {
  let lo = 0;
  let hi = lines.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid]!.timeMs <= ms) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}
