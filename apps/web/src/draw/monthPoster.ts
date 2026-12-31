/** The monthly poster, drawn as a festival bill. */
import type { Language, Translate } from '../i18n';
import { artColors } from '../lib/generatedArt';
import type { RecapSummary } from '../stats/recap';
import {
  AMBER,
  CREAM,
  DISPLAY_FONT,
  drawHills,
  drawLine,
  drawSun,
  drawSunburst,
  fitText,
  H,
  INK,
  TEXT_FONT,
  W,
} from './canvas';
import { LINE_HEIGHT } from './fitText';

export interface PosterContent {
  year: number;
  month: number; // 1-12
  /** null when no artist is known: then `song` takes its place. */
  headliner: { name: string; plays: number } | null;
  /** Up to 7 more artists, most played first. */
  others: string[];
  song: { title: string; artist: string } | null;
  minutes: number;
  tracks: number;
  activeDays: number;
}

export interface PosterCopy {
  month: string;
  /** Under the headliner, or under the song of the month. */
  tagline: string;
  minutes: string;
  minutesLabel: string;
  tracks: string;
  days: string;
  /** The whole poster as text. */
  alt: string;
}

export interface PosterArt {
  image: CanvasImageSource;
  width: number;
  height: number;
}

const APP_NAME = 'Aske Stream';
const SIDE = 32;
const CENTER = W / 2;
const TEXT_WIDTH = W - SIDE * 2;
const BLOCK_GAP = 14;
const SMALL_LINE = 25;
const HEADER_TOP = 40;
const HEADLINER_TOP = 89;
/** Nothing above the hills goes further down: the sun starts here. */
const TEXT_BOTTOM = 570;
const HEADLINER_BOX = { width: TEXT_WIDTH, height: 310, max: 142, min: 56, maxLines: 3 };
const SONG_BOX = { width: TEXT_WIDTH, height: 250, max: 100, min: 40, maxLines: 3 };
const ROWS = [
  { count: 2, size: 42, gap: 28 },
  { count: 2, size: 31, gap: 26 },
  { count: 3, size: 24, gap: 24 },
];
const ROW_MIN_SIZE = 22;
const ROW_LINE = 1.2;
const ART_SIZE = 96;
const ART_TOP = 96;
const SONG_TOP = ART_TOP + ART_SIZE + BLOCK_GAP;
const MAX_OTHERS = ROWS.reduce((total, row) => total + row.count, 0);

/** null for a month without plays: it has no poster. */
export function posterContent(
  recap: RecapSummary,
  year: number,
  month: number,
): PosterContent | null {
  if (recap.plays === 0) return null;
  const [first, ...rest] = recap.topArtists;
  const top = recap.topTracks[0];
  return {
    year,
    month,
    headliner: first ? { name: first.artist, plays: first.plays } : null,
    others: rest.slice(0, MAX_OTHERS).map((a) => a.artist),
    song: !first && top ? { title: top.title, artist: top.artist } : null,
    minutes: recap.minutes,
    tracks: recap.distinctTracks,
    activeDays: recap.activeDays,
  };
}

/** Basque is missing from some browsers' locale data; Spanish writes numbers the same way. */
const localesOf = (language: Language): string[] => (language === 'eu' ? ['eu', 'es'] : [language]);

/** For the browsers that have no Basque dates and would write the month in another language. */
const BASQUE_MONTHS = [
  'urtarrila',
  'otsaila',
  'martxoa',
  'apirila',
  'maiatza',
  'ekaina',
  'uztaila',
  'abuztua',
  'iraila',
  'urria',
  'azaroa',
  'abendua',
];

function monthLabel(year: number, month: number, language: Language): string {
  const format = { month: 'long', year: 'numeric' } as const;
  const missing = language === 'eu' && Intl.DateTimeFormat.supportedLocalesOf('eu').length === 0;
  const label = missing
    ? `${BASQUE_MONTHS[month - 1]} ${year}`
    : new Intl.DateTimeFormat(language, format).format(new Date(year, month - 1, 1));
  return label.charAt(0).toLocaleUpperCase(language) + label.slice(1);
}

export function posterCopy(content: PosterContent, t: Translate, language: Language): PosterCopy {
  const number = new Intl.NumberFormat(localesOf(language), { useGrouping: 'always' });
  // `count` stays a number for 1, which is what picks the singular text.
  const count = (n: number) => ({ count: n === 1 ? 1 : number.format(n) });
  const { headliner, song } = content;
  const copy = {
    month: monthLabel(content.year, content.month, language),
    tagline: headliner ? t('poster.headliner', count(headliner.plays)) : t('poster.song'),
    minutes: number.format(content.minutes),
    minutesLabel: t('poster.minutes', count(content.minutes)),
    tracks: t('poster.tracks', count(content.tracks)),
    days: t('poster.days', count(content.activeDays)),
  };
  const alt = [
    APP_NAME,
    copy.month,
    headliner?.name ?? song?.title,
    copy.tagline,
    content.others.join(', '),
    `${copy.minutes} ${copy.minutesLabel}`,
    copy.tracks,
    copy.days,
  ];
  return { ...copy, alt: alt.filter(Boolean).join('. ') };
}

const display = (size: number): string => `400 ${size}px ${DISPLAY_FONT}`;
const text = (weight: number, size = 18): string => `${weight} ${size}px ${TEXT_FONT}`;

function drawBackground(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = AMBER;
  ctx.fillRect(0, 0, W, H);
  drawSunburst(ctx);
  drawSun(ctx);
  drawHills(ctx);
}

function drawHeader(ctx: CanvasRenderingContext2D, month: string): void {
  ctx.fillStyle = INK;
  ctx.font = text(800);
  ctx.textAlign = 'left';
  drawLine(ctx, APP_NAME, { x: SIDE, top: HEADER_TOP, lineHeight: SMALL_LINE });
  ctx.textAlign = 'right';
  drawLine(ctx, month, { x: W - SIDE, top: HEADER_TOP, lineHeight: SMALL_LINE });
}

/** Big centred name in up to three lines. Returns where it ends. */
function drawTitle(
  ctx: CanvasRenderingContext2D,
  name: string,
  top: number,
  box: typeof HEADLINER_BOX,
): number {
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.font = display(box.max);
  const { lines, size } = fitText(ctx, name.toLocaleUpperCase(), box);
  const lineHeight = size * LINE_HEIGHT;
  lines.forEach((line, i) =>
    drawLine(ctx, line, { x: CENTER, top: top + i * lineHeight, lineHeight }),
  );
  return top + lines.length * lineHeight;
}

function drawTagline(ctx: CanvasRenderingContext2D, tagline: string, top: number): number {
  ctx.font = text(700);
  ctx.textAlign = 'center';
  drawLine(ctx, tagline, { x: CENTER, top, lineHeight: SMALL_LINE, maxWidth: TEXT_WIDTH });
  return top + SMALL_LINE;
}

function widthsAt(ctx: CanvasRenderingContext2D, names: string[], size: number): number[] {
  ctx.font = display(size);
  return names.map((name) => ctx.measureText(name).width);
}

/** The largest size, and as many names, as fit in one line. */
function fitRow(
  ctx: CanvasRenderingContext2D,
  names: string[],
  row: (typeof ROWS)[number],
): { names: string[]; widths: number[]; size: number; total: number } | null {
  const kept = names.filter((n) => (widthsAt(ctx, [n], ROW_MIN_SIZE)[0] ?? 0) <= TEXT_WIDTH);
  for (; kept.length > 0; kept.pop()) {
    for (let size = row.size; size >= ROW_MIN_SIZE; size -= 1) {
      const widths = widthsAt(ctx, kept, size);
      const total = widths.reduce((sum, w) => sum + w, row.gap * (kept.length - 1));
      if (total <= TEXT_WIDTH) return { names: kept, widths, size, total };
    }
  }
  return null;
}

function drawRows(ctx: CanvasRenderingContext2D, others: string[], start: number): void {
  let top = start;
  let next = 0;
  ctx.fillStyle = INK;
  for (const row of ROWS) {
    const names = others.slice(next, next + row.count).map((n) => n.toLocaleUpperCase());
    next += row.count;
    const fitted = names.length > 0 ? fitRow(ctx, names, row) : null;
    if (!fitted) continue;
    const lineHeight = fitted.size * ROW_LINE;
    if (top + lineHeight > TEXT_BOTTOM) return;
    ctx.font = display(fitted.size);
    ctx.textAlign = 'left';
    let x = CENTER - fitted.total / 2;
    fitted.names.forEach((name, i) => {
      drawLine(ctx, name, { x, top, lineHeight });
      x += (fitted.widths[i] ?? 0) + row.gap;
    });
    top += lineHeight + BLOCK_GAP;
  }
}

/** The cover cropped to a square, or an amber square with a note. */
function drawSongArt(
  ctx: CanvasRenderingContext2D,
  seed: string,
  art: PosterArt | undefined,
): void {
  const x = CENTER - ART_SIZE / 2;
  if (art) {
    const side = Math.min(art.width, art.height);
    const [sx, sy] = [(art.width - side) / 2, (art.height - side) / 2];
    ctx.drawImage(art.image, sx, sy, side, side, x, ART_TOP, ART_SIZE, ART_SIZE);
    return;
  }
  const { from, to, ink } = artColors(seed);
  const gradient = ctx.createLinearGradient(x, ART_TOP, x + ART_SIZE, ART_TOP + ART_SIZE);
  gradient.addColorStop(0, from);
  gradient.addColorStop(1, to);
  ctx.fillStyle = gradient;
  ctx.fillRect(x, ART_TOP, ART_SIZE, ART_SIZE);
  // A quaver: head, stem and flag.
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(x + 40, ART_TOP + 66, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x + 47, ART_TOP + 24, 6, 42);
  ctx.beginPath();
  ctx.moveTo(x + 53, ART_TOP + 24);
  ctx.lineTo(x + 72, ART_TOP + 38);
  ctx.lineTo(x + 72, ART_TOP + 50);
  ctx.lineTo(x + 53, ART_TOP + 38);
  ctx.closePath();
  ctx.fill();
}

function drawFooter(ctx: CanvasRenderingContext2D, copy: PosterCopy): void {
  ctx.textAlign = 'left';
  ctx.font = display(84);
  ctx.fillStyle = AMBER;
  drawLine(ctx, copy.minutes, { x: SIDE, top: 807, lineHeight: 92 });
  ctx.fillStyle = CREAM;
  ctx.font = text(700);
  drawLine(ctx, copy.minutesLabel, { x: SIDE, top: 899, lineHeight: SMALL_LINE });
  ctx.textAlign = 'right';
  drawLine(ctx, copy.tracks, { x: W - SIDE, top: 870, lineHeight: 27 });
  drawLine(ctx, copy.days, { x: W - SIDE, top: 897, lineHeight: 27 });
}

/** `art` is the cover of the song of the month, only used when no artist is known. */
export function drawMonthPoster(
  ctx: CanvasRenderingContext2D,
  content: PosterContent,
  copy: PosterCopy,
  art?: PosterArt,
): void {
  drawBackground(ctx);
  drawHeader(ctx, copy.month);
  const { headliner, song } = content;
  if (headliner) {
    const end = drawTitle(ctx, headliner.name, HEADLINER_TOP, HEADLINER_BOX);
    const tagged = drawTagline(ctx, copy.tagline, end + BLOCK_GAP);
    drawRows(ctx, content.others, tagged + BLOCK_GAP);
  } else if (song) {
    drawSongArt(ctx, `${song.title}|${song.artist}`, art);
    const end = drawTitle(ctx, song.title, SONG_TOP, SONG_BOX);
    drawTagline(ctx, copy.tagline, end + BLOCK_GAP);
  }
  drawFooter(ctx, copy);
}
