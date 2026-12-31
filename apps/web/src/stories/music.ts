/**
 * The music behind the stories, in an <audio> of its own: it never goes through the player, so it
 * does not count as a listen, teach the suggestions or change the queue.
 */

/** Where in a song the piece starts. */
export const CLIP_FROM = 0.35;
export const FADE_MS = 600;
const FADE_STEP_MS = 30;

export interface PlayerSnapshot {
  mode: 'idle' | 'track' | 'radio';
  isPlaying: boolean;
  buffering: boolean;
}

export interface BorrowedPlayer {
  getState(): PlayerSnapshot & { pause(): void; resume(): void };
  subscribe(listener: (state: PlayerSnapshot, previous: PlayerSnapshot) => void): () => void;
}

/**
 * Silences the player while the stories are on; the result gives it back. What is put on from
 * outside (notification, car) wins: `onTaken` is told and nothing is resumed later. In a Jam the
 * player is left alone, since pausing it would pause the others.
 */
export function borrowPlayer(
  player: BorrowedPlayer,
  inJam: boolean,
  onTaken: () => void,
): () => void {
  if (inJam) return () => undefined;
  const before = player.getState();
  // A station that is still connecting is not "playing" yet, but it was about to.
  const wasOn = before.isPlaying || (before.mode === 'radio' && before.buffering);
  before.pause();
  let taken = false;
  const unsubscribe = player.subscribe((state, previous) => {
    if (taken || !state.isPlaying || previous.isPlaying) return;
    taken = true;
    onTaken();
  });
  return () => {
    unsubscribe();
    if (wasOn && !taken) player.getState().resume();
  };
}

interface Song {
  title: string;
  artist: string;
}

/** Songs of the library that can sound now: saved ones first, only those with data saver. */
export function musicCandidates(
  songs: Song[],
  deps: {
    find: (song: Song) => { id: string } | null;
    saved: (id: string) => boolean;
    playable: (id: string) => boolean;
    dataSaver: boolean;
  },
): string[] {
  const ids = [...new Set(songs.flatMap((song) => deps.find(song)?.id ?? []))];
  const saved = ids.filter(deps.saved);
  if (deps.dataSaver) return saved;
  return [...saved, ...ids.filter((id) => !deps.saved(id) && deps.playable(id))];
}

export type ClipElement = Pick<
  HTMLAudioElement,
  | 'src'
  | 'volume'
  | 'muted'
  | 'loop'
  | 'currentTime'
  | 'duration'
  | 'paused'
  | 'onloadedmetadata'
  | 'play'
  | 'pause'
  | 'removeAttribute'
  | 'load'
>;

export interface MusicDeps {
  element: ClipElement;
  candidates: (songs: Song[]) => string[];
  source: (id: string) => Promise<string | null>;
  volume: () => number;
}

const revoke = (src: string) => {
  if (src.startsWith('blob:')) URL.revokeObjectURL(src);
};

/** Ramps the volume of an element; a new ramp, or `cancel`, ends the one running. */
function createFader(element: ClipElement) {
  let timer: ReturnType<typeof setInterval> | undefined;
  let finish: () => void = () => undefined;
  const cancel = () => {
    clearInterval(timer);
    finish();
  };
  function to(target: number): Promise<void> {
    cancel();
    const from = element.volume;
    let spent = 0;
    return new Promise<void>((resolve) => {
      finish = resolve;
      timer = setInterval(() => {
        spent += FADE_STEP_MS;
        const part = Math.min(1, spent / FADE_MS);
        element.volume = Math.min(1, Math.max(0, from + (target - from) * part));
        if (part === 1) cancel();
      }, FADE_STEP_MS);
    });
  }
  return { to, cancel };
}

/** What is in the element: loading a piece of a song, sounding it and letting it go. */
function createClip(element: ClipElement, volume: () => number) {
  const fade = createFader(element);
  let id: string | null = null;

  return {
    id: () => id,
    fadeOut: () => fade.to(0),
    load(next: string, src: string) {
      id = next;
      element.loop = true;
      element.volume = 0;
      element.onloadedmetadata = () => {
        element.onloadedmetadata = null;
        if (Number.isFinite(element.duration)) element.currentTime = element.duration * CLIP_FROM;
      };
      element.src = src;
    },
    unload() {
      fade.cancel();
      element.pause();
      element.onloadedmetadata = null;
      revoke(element.src);
      element.removeAttribute('src');
      element.load();
      id = null;
    },
    /** Sounds what is loaded and brings it up to the volume of the user. */
    async start() {
      try {
        if (element.paused) await element.play();
      } catch (err) {
        // Silence is a fine outcome: the stories are read, not heard.
        console.warn('[aske-stories] the music could not start', err);
        return;
      }
      await fade.to(volume());
    },
  };
}

/** The first song that can be read, or null. Stops looking once it is no longer `wanted`. */
async function firstReadable(
  ids: string[],
  source: MusicDeps['source'],
  wanted: () => boolean,
): Promise<{ id: string; src: string } | null> {
  for (const id of ids) {
    const src = await source(id).catch((err) => {
      console.warn('[aske-stories] a song could not be read', err);
      return null;
    });
    if (src) return { id, src };
    if (!wanted()) return null;
  }
  return null;
}

export function createStoryMusic({ element, candidates, source, volume }: MusicDeps) {
  const clip = createClip(element, volume);
  /** Every new request makes the ones still loading give up. */
  let seq = 0;
  let paused = false;
  let stopped = false;

  const start = () => (paused ? undefined : void clip.start());

  async function change(ids: string[], mine: number) {
    if (clip.id() !== null) {
      await clip.fadeOut();
      if (mine !== seq) return;
      clip.unload();
    }
    const found = await firstReadable(ids, source, () => mine === seq);
    if (mine !== seq || !found) return revoke(found?.src ?? '');
    clip.load(found.id, found.src);
    start();
  }

  return {
    /** To be called from the tap that starts: Safari only lets an element sound after one. */
    unlock() {
      if (clip.id() === null) element.load();
    },
    /** The first of these songs that can sound; the one already on is not restarted. */
    play(songs: Song[]) {
      if (stopped) return;
      const ids = candidates(songs);
      const mine = ++seq;
      if (clip.id() !== null && ids[0] === clip.id()) return start();
      void change(ids, mine);
    },
    setPaused(next: boolean) {
      paused = next;
      if (stopped || clip.id() === null) return;
      if (next) element.pause();
      else start();
    },
    setMuted: (muted: boolean) => void (element.muted = muted),
    /** For good: nothing sounds after this, whatever was still on its way. */
    stop() {
      stopped = true;
      seq++;
      clip.unload();
    },
  };
}

export type StoryMusic = ReturnType<typeof createStoryMusic>;
