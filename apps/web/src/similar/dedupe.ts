export interface SongLike {
  title: string;
  artist: string;
  sourceRef?: string | null;
}

export interface KnownSongs {
  videoIds: Set<string>;
  keys: Set<string>;
}

const NOISE_WORDS =
  /\b(official|oficial)( (music|lyric))?( (video|audio|videoclip))?\b|\b(music|lyric) video\b|\b(videoclip|lyrics|letra|hd|4k|visualizer|remastered)\b/g;

function clean(text: string, extraNoise?: RegExp): string {
  let out = text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ');
  if (extraNoise) out = out.replace(extraNoise, ' ');
  return out
    .replace(NOISE_WORDS, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const cleanArtist = (artist: string) => clean(artist, /vevo\b|-\s*topic\b/g);

/** Normalised "title|artist": lowercase, no accents, no bracketed parts, no noise words. */
export function songKey(title: string, artist: string): string {
  return `${clean(title)}|${cleanArtist(artist)}`;
}

/** Keys a YouTube video may match: (title, author) and, if the title is "A - B …", (B …, A) and (B, A). */
export function videoKeys(video: { title: string; author: string }): string[] {
  const keys = [songKey(video.title, video.author)];
  const parts = video.title.split(/\s[-–—]\s/);
  if (parts.length >= 2 && parts[0]) {
    keys.push(songKey(parts.slice(1).join(' '), parts[0]));
    if (parts.length > 2) keys.push(songKey(parts[1]!, parts[0]));
  }
  return keys;
}

// A key with no title (everything was noise) would match unrelated songs.
const usable = (key: string) => !key.startsWith('|');

/** Index of songs the user already has or already heard. extraVideoIds: ids with no title. */
export function knownSongs(
  songs: Iterable<SongLike>,
  extraVideoIds: Iterable<string> = [],
): KnownSongs {
  const known: KnownSongs = { videoIds: new Set(extraVideoIds), keys: new Set() };
  for (const song of songs) {
    if (song.sourceRef) known.videoIds.add(song.sourceRef);
    const key = songKey(song.title, song.artist);
    if (usable(key)) known.keys.add(key);
  }
  return known;
}

export function isKnown(
  video: { id: string; title: string; author: string },
  known: KnownSongs,
): boolean {
  return (
    known.videoIds.has(video.id) ||
    videoKeys(video).some((key) => usable(key) && known.keys.has(key))
  );
}

/** Marks a video as known so a later candidate of the same song is skipped. */
export function remember(video: { id: string; title: string; author: string }, known: KnownSongs) {
  known.videoIds.add(video.id);
  for (const key of videoKeys(video)) if (usable(key)) known.keys.add(key);
}
