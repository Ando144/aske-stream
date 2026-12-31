/** Draws any scene of a deck. `progress` 0..1 is the entrance; `timeMs` moves the background. */
import type { SceneId, StoryDeck } from '../model';
import { drawArtist } from './artist';
import { drawClock } from './clock';
import { drawDiscoveries } from './discoveries';
import { drawIntro } from './intro';
import type { SceneDraw } from './kit';
import { drawMinutes } from './minutes';
import { drawPersonality } from './personality';
import { drawSongs } from './songs';
import { drawStreak } from './streak';
import { drawSummary } from './summary';

export { prepareDeck } from '../prepare';

/** How long the entrance of each scene takes. */
export const ENTRANCE_MS: Record<SceneId, number> = {
  intro: 1600,
  minutes: 1800,
  artist: 1600,
  songs: 1800,
  clock: 1600,
  streak: 1800,
  discoveries: 1700,
  personality: 1500,
  summary: 1400,
};

const SCENES: Record<SceneId, SceneDraw> = {
  intro: drawIntro,
  minutes: drawMinutes,
  artist: drawArtist,
  songs: drawSongs,
  clock: drawClock,
  streak: drawStreak,
  discoveries: drawDiscoveries,
  personality: drawPersonality,
  summary: drawSummary,
};

/** The context has to be scaled to the logical size, 540 × 960. */
export function drawScene(
  ctx: CanvasRenderingContext2D,
  deck: StoryDeck,
  index: number,
  progress: number,
  timeMs: number,
): void {
  const scene = deck.scenes[index];
  if (!scene) return;
  ctx.save();
  SCENES[scene.id](ctx, deck.data, progress, timeMs);
  ctx.restore();
}
