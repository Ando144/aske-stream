import { LIMITS } from '../index';
import {
  SPOTIFY_LIMITS,
  type ParcelPlaylist,
  type SourcePlaylist,
  type SourceTrack,
} from './types';

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/g;
const PLAYLIST_URL = /^https:\/\/open\.spotify\.com\/playlist\/[A-Za-z0-9]{22}$/;
const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;
const TRACK_KEY = /^(?:sp:[A-Za-z0-9]{22}|tx:[^|]*\|[^|]*)$/;
const MAX_DURATION_MS = 86_400_000;

export function normalizeText(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function sourceTrackKey(t: SourceTrack): string {
  if (t.spotifyId) return `sp:${t.spotifyId}`;
  return `tx:${normalizeText(t.title)}|${normalizeText(t.artists[0] ?? '')}`;
}

function isTrackKey(raw: unknown): raw is string {
  return (
    typeof raw === 'string' &&
    raw.length <= SPOTIFY_LIMITS.skippedKeyMaxLength &&
    TRACK_KEY.test(raw)
  );
}

/** Valid keys without repeats, capped; losing a key only means that song is offered again. */
export function sanitizeSkippedKeys(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter(isTrackKey))].slice(0, SPOTIFY_LIMITS.playlistMaxTracks);
}

function cut(text: string, max: number): string {
  return Array.from(text).slice(0, max).join('').trim();
}

function cleanText(raw: unknown, max: number): string {
  return typeof raw === 'string' ? cut(raw.replace(CONTROL_CHARS, '').trim(), max) : '';
}

function sanitizeArtists(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((artist) => cleanText(artist, LIMITS.nameMax))
    .filter((artist) => artist !== '')
    .slice(0, SPOTIFY_LIMITS.artistsMax);
}

function sanitizeDuration(raw: unknown): number {
  if (typeof raw !== 'number' || !(raw >= 0 && raw <= MAX_DURATION_MS)) return 0;
  return Math.round(raw);
}

function sanitizeTrack(raw: unknown): SourceTrack | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const title = cleanText(r.title, LIMITS.titleMax);
  if (!title) return null;
  const track: SourceTrack = {
    title,
    artists: sanitizeArtists(r.artists),
    durationMs: sanitizeDuration(r.durationMs),
  };
  if (typeof r.spotifyId === 'string' && SPOTIFY_ID.test(r.spotifyId)) {
    track.spotifyId = r.spotifyId;
  }
  return track;
}

export function sanitizeSourcePlaylist(raw: unknown): SourcePlaylist | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const name = cleanText(r.name, LIMITS.nameMax);
  if (!name || !Array.isArray(r.tracks)) return null;
  const tracks = r.tracks
    .map(sanitizeTrack)
    .filter((track): track is SourceTrack => track !== null);
  if (tracks.length === 0 || tracks.length > SPOTIFY_LIMITS.playlistMaxTracks) return null;
  const playlist: SourcePlaylist = { name, tracks };
  if (typeof r.sourceUrl === 'string' && PLAYLIST_URL.test(r.sourceUrl)) {
    playlist.sourceUrl = r.sourceUrl;
  }
  return playlist;
}

export function sanitizeParcelPlaylist(raw: unknown): ParcelPlaylist | null {
  const playlist = sanitizeSourcePlaylist(raw);
  if (!playlist) return null;
  const skippedKeys = sanitizeSkippedKeys((raw as { skippedKeys?: unknown }).skippedKeys);
  return skippedKeys.length ? { ...playlist, skippedKeys } : playlist;
}

export function splitLongPlaylist(
  p: SourcePlaylist,
  max: number = SPOTIFY_LIMITS.playlistMaxTracks,
): SourcePlaylist[] {
  if (p.tracks.length <= max) return [p];
  return Array.from({ length: Math.ceil(p.tracks.length / max) }, (_, i) => {
    const suffix = ` · ${i + 1}`;
    return {
      ...p,
      name: cut(p.name, LIMITS.nameMax - Array.from(suffix).length) + suffix,
      tracks: p.tracks.slice(i * max, (i + 1) * max),
    };
  });
}
