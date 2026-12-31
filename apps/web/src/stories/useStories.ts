/** What the stories screen needs from the app: the year, the player and the clock. */
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useLocation } from 'wouter';
import { H, W } from '../draw/canvas';
import { t, useI18n } from '../i18n';
import { findTrackByTitle } from '../lib/trackLookup';
import { availableOffline, canPlayNow, sourceFor } from '../player/target';
import type { Insights } from '../stats/insights';
import { useJam } from '../stores/jam';
import { useLibrary } from '../stores/library';
import { useNotices } from '../stores/notices';
import { usePlayer } from '../stores/player';
import { usePrefs } from '../stores/prefs';
import { recapVisible, useStats } from '../stores/stats';
import { toast } from '../stores/ui';
import { borrowPlayer, createStoryMusic, musicCandidates, type StoryMusic } from './music';
import { buildDeck, type StoryDeck } from './model';
import { drawScene, ENTRANCE_MS, prepareDeck } from './scenes';
import { advance, barFill, entrance, goTo, START, storyGate, type Timeline } from './timeline';

export const CANVAS_WIDTH = 720;
export const CANVAS_HEIGHT = (CANVAS_WIDTH * H) / W;
/** A frame that took longer than this (the app was busy) does not skip ahead. */
const MAX_FRAME_MS = 100;

/** The year asked for, or null while it loads; sends back to the Recap when it cannot be shown. */
export function useYearInsights(param: string): Insights | null {
  const [, navigate] = useLocation();
  const [insights, setInsights] = useState<Insights | null>(null);

  useEffect(() => {
    let stale = false;
    const refuse = (why: 'consent' | 'noData' | 'early' | 'load', year = 0) => {
      toast(t(`stories.err.${why}`, { year: year + 1 }));
      navigate('/recap', { replace: true });
    };
    const gate = storyGate(param, recapVisible(useStats.getState().consent), Date.now());
    if ('why' in gate) return refuse(gate.why, gate.year);
    useStats
      .getState()
      .loadInsights({ kind: 'year', year: gate.year })
      .then((loaded) => {
        if (stale) return;
        if (loaded.recap.plays === 0) return refuse('noData');
        setInsights(loaded);
        useNotices.getState().recapShown({ kind: 'year', year: gate.year });
      })
      .catch((err) => {
        console.error('Could not load the yearly Recap', err);
        if (!stale) refuse('load');
      });
    return () => {
      stale = true;
    };
  }, [param, navigate]);

  return insights;
}

/** The scenes in the language of the app, once their fonts and covers are there. */
export function useStoryDeck(year: number, insights: Insights): StoryDeck | null {
  const language = useI18n((s) => s.language);
  // The texts are fixed when the deck is built: another language needs another deck.
  const built = useMemo(() => buildDeck(year, insights), [year, insights, language]);
  const [ready, setReady] = useState<StoryDeck | null>(null);

  useEffect(() => {
    let stale = false;
    const show = () => !stale && setReady(built);
    prepareDeck(built).then(show, (err) => {
      // Drawn with what there is: the covers and fonts are not the story.
      console.error('Could not prepare the stories', err);
      show();
    });
    return () => {
      stale = true;
    };
  }, [built]);

  return ready;
}

function newMusic(): StoryMusic {
  const element = new Audio();
  element.muted = usePlayer.getState().muted;
  return createStoryMusic({
    element,
    candidates: (songs) =>
      musicCandidates(songs, {
        find: (song) =>
          findTrackByTitle(useLibrary.getState().tracks, song.title, song.artist) ?? null,
        saved: availableOffline,
        playable: canPlayNow,
        dataSaver: usePrefs.getState().dataSaver,
      }),
    source: sourceFor,
    volume: () => usePlayer.getState().volume,
  });
}

/** Pauses the player for as long as the screen is there; in a Jam there is no music at all. */
export function useStoryMusic(): { music: RefObject<StoryMusic | null>; inJam: boolean } {
  const [inJam] = useState(() => useJam.getState().session !== null);
  const music = useRef<StoryMusic | null>(null);

  useEffect(() => {
    const own = newMusic();
    music.current = own;
    if (inJam) own.stop();
    const release = borrowPlayer(usePlayer, inJam, own.stop);
    return () => {
      own.stop();
      release();
    };
  }, [inJam]);

  return { music, inJam };
}

export type PauseReason = 'hold' | 'key' | 'share' | 'hidden';

interface Clock {
  at: Timeline;
  /** Moves the background; only runs with the scenes. */
  time: number;
  paused: Set<PauseReason>;
}

interface Screen {
  deck: StoryDeck;
  canvas: RefObject<HTMLCanvasElement | null>;
  bars: RefObject<HTMLDivElement | null>;
  still: boolean;
}

function paintBars(bars: HTMLDivElement | null, at: Timeline, still: boolean): void {
  Array.from(bars?.children ?? []).forEach((bar, i) => {
    const fill = bar.firstElementChild as HTMLElement;
    fill.style.transform = `scaleX(${barFill(at, i, still)})`;
  });
}

/** Draws on every frame what has changed, and moves the clock while nothing holds it. */
function useFrames(
  { deck, canvas, bars, still }: Screen,
  clock: RefObject<Clock>,
  started: boolean,
  onScene: (index: number) => void,
): void {
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    let last = performance.now();
    let drawn = '';
    let frame = requestAnimationFrame(function loop(now) {
      frame = requestAnimationFrame(loop);
      const c = clock.current;
      const dt = Math.min(now - last, MAX_FRAME_MS);
      last = now;
      if (started && !still && c.paused.size === 0) {
        c.at = advance(c.at, dt, deck.scenes.length);
        c.time += dt;
        onScene(c.at.index);
      }
      paintBars(bars.current, c.at, still);
      const scene = deck.scenes[c.at.index];
      if (!scene) return;
      // The cover is the first scene, finished.
      const progress = entrance(c.at.elapsed, ENTRANCE_MS[scene.id], still || !started);
      const time = still ? 0 : c.time;
      const key = `${c.at.index}|${progress}|${time}`;
      if (key === drawn) return;
      drawn = key;
      ctx.setTransform(CANVAS_WIDTH / W, 0, 0, CANVAS_HEIGHT / H, 0, 0);
      drawScene(ctx, deck, c.at.index, progress, time);
    });
    return () => cancelAnimationFrame(frame);
  }, [deck, canvas, bars, still, started, clock, onScene]);
}

/** Runs the stories: which scene is on, what holds it and what sounds. */
export function usePlayback(screen: Screen, music: RefObject<StoryMusic | null>) {
  const { deck } = screen;
  const count = deck.scenes.length;
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const clock = useRef<Clock>({ at: START, time: 0, paused: new Set() });
  useFrames(screen, clock, started, setIndex);

  const pause = useCallback(
    (reason: PauseReason, on: boolean) => {
      const { paused } = clock.current;
      if (on) paused.add(reason);
      else paused.delete(reason);
      music.current?.setPaused(paused.size > 0);
    },
    [music],
  );
  const togglePause = useCallback(() => pause('key', !clock.current.paused.has('key')), [pause]);
  const go = useCallback(
    (to: number) => {
      clock.current.at = goTo(to, count);
      // A new scene would be blank if it stayed paused.
      pause('key', false);
      setIndex(clock.current.at.index);
    },
    [count, pause],
  );
  const start = useCallback(() => {
    music.current?.unlock();
    go(0);
    setStarted(true);
  }, [go, music]);

  useEffect(() => {
    const follow = () => pause('hidden', document.visibilityState === 'hidden');
    follow();
    document.addEventListener('visibilitychange', follow);
    return () => document.removeEventListener('visibilitychange', follow);
  }, [pause]);

  const scene = deck.scenes[index];
  useEffect(() => {
    if (started && scene) music.current?.play(scene.music);
  }, [started, scene, music]);

  return { started, start, index, go, pause, togglePause };
}
