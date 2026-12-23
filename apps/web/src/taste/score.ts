import { songKey } from '../similar/dedupe';
import type { Affinity, SongRef, TasteEvent } from './types';

const DAY_MS = 86_400_000;
/** Two half-lives: this week and the taste of always. */
const PROFILES = [
  { halfLifeDays: 7, weight: 0.6 },
  { halfLifeDays: 60, weight: 0.4 },
];
const ARTIST_WEIGHT = 0.6;
const SONG_WEIGHT = 0.4;
/** A listen from this share on was finished; below SKIP_RATIO it was skipped. */
const FINISHED_RATIO = 0.8;
const SKIP_RATIO = 0.2;

interface Signal {
  value: number;
  at: number;
}

export function artistKey(artist: string): string {
  const first = artist.split(/,|\bfeat\.|\bft\./i)[0] ?? '';
  return songKey('', first).slice(1);
}

/** Empty when nothing of the title survives: it would match unrelated songs. */
function titleKey({ title, artist }: SongRef): string {
  const key = songKey(title, artist);
  return key.startsWith('|') ? '' : key;
}

function signalValue(event: TasteEvent, repeated: boolean): number {
  if (event.kind === 'keep') return 2;
  if (event.ratio < SKIP_RATIO) return event.suggested ? -1 : -0.5;
  if (event.ratio < FINISHED_RATIO) return 0.1;
  return repeated ? 1.5 : 1;
}

function add(map: Map<string, Signal[]>, key: string, signal: Signal): void {
  if (!key) return;
  const list = map.get(key);
  if (list) list.push(signal);
  else map.set(key, [signal]);
}

function collect(events: readonly TasteEvent[]) {
  const songs = new Map<string, Signal[]>();
  const artists = new Map<string, Signal[]>();
  const finishedAt = new Map<string, number>();
  for (const event of [...events].sort((a, b) => a.at - b.at)) {
    const song = titleKey(event);
    const finished = event.kind === 'listen' && event.ratio >= FINISHED_RATIO;
    const previous = finished ? finishedAt.get(song) : undefined;
    const repeated = previous !== undefined && event.at - previous <= DAY_MS;
    if (finished && song) finishedAt.set(song, event.at);
    const signal = { value: signalValue(event, repeated), at: event.at };
    add(songs, song, signal);
    add(artists, artistKey(event.artist), signal);
  }
  return { songs, artists };
}

/** One profile, bounded to -1…1. A lone skip is damped by n / (n + 2). */
function bounded(signals: readonly Signal[], halfLifeDays: number, now: number): number {
  let positive = 0;
  let negative = 0;
  let skips = 0;
  for (const { value, at } of signals) {
    const ageDays = Math.max(0, now - at) / DAY_MS;
    const decayed = value * 2 ** (-ageDays / halfLifeDays);
    if (value > 0) positive += decayed;
    else {
      negative += decayed;
      skips++;
    }
  }
  const sum = positive + negative * (skips / (skips + 2));
  return sum / (Math.abs(sum) + 2);
}

function values(map: Map<string, Signal[]>, now: number): Map<string, number> {
  const out = new Map<string, number>();
  for (const [key, signals] of map) {
    const value = PROFILES.reduce(
      (total, p) => total + p.weight * bounded(signals, p.halfLifeDays, now),
      0,
    );
    out.set(key, value);
  }
  return out;
}

export function buildAffinity(events: readonly TasteEvent[], now: number): Affinity {
  const collected = collect(events);
  const songs = values(collected.songs, now);
  const artists = values(collected.artists, now);
  return (song) =>
    ARTIST_WEIGHT * (artists.get(artistKey(song.artist)) ?? 0) +
    SONG_WEIGHT * (songs.get(titleKey(song)) ?? 0);
}
