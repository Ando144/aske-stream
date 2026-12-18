import { cachedLoudness, loudnessFor } from '../audio/analyze';
import { normalizationGain } from '../audio/loudness';
import { usePrefs } from '../stores/prefs';
import { setNormGain } from './gain';
import { rt } from './runtime';

let current: { id: string; src: string; podcast: boolean } | null = null;

/** Sets the loudness gain for the song that is starting; never blocks playback. */
export async function normalizeFor(
  trackId: string,
  src: string,
  isPodcast: boolean,
): Promise<void> {
  current = { id: trackId, src, podcast: isPodcast };
  if (!usePrefs.getState().normalizeVolume || isPodcast) {
    setNormGain(1, 0);
    return;
  }
  const cached = await cachedLoudness(trackId);
  if (cached !== undefined) {
    if (isStillCurrent(trackId)) setNormGain(normalizationGain(cached), 0);
    return;
  }
  // Until we know the loudness the song plays untouched.
  setNormGain(1, 0);
  const lufs = await loudnessFor(trackId, src);
  if (lufs !== null && isStillCurrent(trackId)) setNormGain(normalizationGain(lufs));
}

function isStillCurrent(trackId: string): boolean {
  return rt.loadedId === trackId && current?.id === trackId && usePrefs.getState().normalizeVolume;
}

/** Forgets the current song (radio): the gain goes back to neutral. */
export function resetNormalizer(): void {
  current = null;
  setNormGain(1, 0);
}

let wired = false;
/** React to the setting being toggled while a song is playing. */
export function watchNormalizePref(): void {
  if (wired) return;
  wired = true;
  let was = usePrefs.getState().normalizeVolume;
  usePrefs.subscribe((s) => {
    if (s.normalizeVolume === was) return;
    was = s.normalizeVolume;
    if (!was) {
      setNormGain(1);
      return;
    }
    if (current) void normalizeFor(current.id, current.src, current.podcast);
  });
}
