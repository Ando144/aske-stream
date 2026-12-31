/** Fonts and covers, ready before the first frame. */
import { loadPosterFonts } from '../draw/canvas';
import { findTrackByTitle } from '../lib/trackLookup';
import { normalizeText } from '../lib/format';
import { resolveCoverDataUrl } from '../storage/media';
import type { LocalTrack } from '../storage/types';
import { useLibrary } from '../stores/library';
import { artistKey, songKey, type CoverImage, type StoryData } from './data';
import type { StoryDeck } from './model';
import { forgetLayouts } from './scenes/kit';

/** A cover that takes longer than this is drawn in amber instead. */
const COVER_TIMEOUT_MS = 4000;

/** As a data: URL: a picture from another server would block the export. */
async function loadCover(track: LocalTrack): Promise<CoverImage | null> {
  const url = await resolveCoverDataUrl(track);
  if (!url) return null;
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch (err) {
    console.error('Could not read a cover for the stories', err);
    return null;
  }
  return { image, width: image.naturalWidth, height: image.naturalHeight };
}

const within = <T>(ms: number, work: Promise<T>): Promise<T | null> =>
  Promise.race([work, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);

/** The songs of the library whose covers the scenes show, by the key they are drawn with. */
function wanted(data: StoryData): [string, LocalTrack][] {
  const { tracks } = useLibrary.getState();
  const found: [string, LocalTrack][] = [];
  for (const song of data.songs) {
    const track = findTrackByTitle(tracks, song.title, song.artist);
    if (track?.hasCover) found.push([songKey(song), track]);
  }
  const name = data.artist?.name;
  if (name !== undefined) {
    const sameArtist = (t: LocalTrack) =>
      t.hasCover && normalizeText(t.artist) === normalizeText(name);
    // Their most played song first; otherwise any of theirs.
    const played = found.find(([, track]) => sameArtist(track))?.[1];
    const track = played ?? Object.values(tracks).find(sameArtist);
    if (track) found.push([artistKey(name), track]);
  }
  return found;
}

export async function prepareDeck(deck: StoryDeck): Promise<void> {
  const { data } = deck;
  const covers = wanted(data).map(async ([key, track]) => {
    const art = await within(COVER_TIMEOUT_MS, loadCover(track));
    if (art) data.covers.set(key, art);
  });
  await Promise.all([loadPosterFonts(), ...covers]);
  forgetLayouts(data);
}
