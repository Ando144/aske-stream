/** Where the stories are: which scene, how far into it, and whether they can be seen at all. */

export const SCENE_MS = 7000;
/** The part of the screen, from the left, where a tap goes back. */
const BACK_SHARE = 1 / 3;

export interface Timeline {
  index: number;
  /** Time spent on the scene, up to `SCENE_MS`. */
  elapsed: number;
}

export const START: Timeline = { index: 0, elapsed: 0 };

export function goTo(index: number, count: number): Timeline {
  return { index: Math.min(Math.max(index, 0), Math.max(count - 1, 0)), elapsed: 0 };
}

/** The last scene stays on screen once its time is up. */
export function advance({ index, elapsed }: Timeline, dt: number, count: number): Timeline {
  const next = elapsed + dt;
  if (next >= SCENE_MS && index < count - 1) return goTo(index + 1, count);
  return { index, elapsed: Math.min(next, SCENE_MS) };
}

/** How full the bar of scene `i` is, 0..1. `still`: nothing runs by itself. */
export function barFill(at: Timeline, i: number, still: boolean): number {
  if (i !== at.index) return i < at.index ? 1 : 0;
  return still ? 1 : at.elapsed / SCENE_MS;
}

/** Progress of the animated entrance of a scene. */
export function entrance(elapsed: number, ms: number, still: boolean): number {
  return still ? 1 : Math.min(1, elapsed / ms);
}

export function tapStep(x: number, width: number): 1 | -1 {
  return x < width * BACK_SHARE ? -1 : 1;
}

export type StoryGate = { year: number } | { why: 'consent' | 'noData' | 'early'; year?: number };

/** Whether `/recap/:year` can be opened. Having music in that year is checked once it is read. */
export function storyGate(param: string, recapOn: boolean, now: number): StoryGate {
  if (!/^\d{4}$/.test(param)) return { why: 'noData' };
  const year = Number(param);
  if (!recapOn) return { why: 'consent' };
  return new Date(now).getFullYear() > year ? { year } : { why: 'early', year };
}
