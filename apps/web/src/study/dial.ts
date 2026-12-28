import { STUDY_MAX_MIN, STUDY_MIN_MIN } from './session';

/** The study time dial: one turn is 60 minutes, clockwise from the top. */
const TURN_MIN = 60;
const DRAG_STEP_MIN = 5;

function clamp(minutes: number): number {
  return Math.min(STUDY_MAX_MIN, Math.max(STUDY_MIN_MIN, minutes));
}

/** Full turns to paint and the part of the current one (a whole hour is a full ring). */
export function dialParts(minutes: number): { laps: number; fraction: number } {
  const laps = Math.max(0, Math.ceil(minutes / TURN_MIN) - 1);
  return { laps, fraction: (minutes - laps * TURN_MIN) / TURN_MIN };
}

/**
 * Where the pointer is, as minutes on the turn closest to `position`. Not limited, so a drag can
 * remember how far it went past an end and never come out at the other one.
 */
export function dialDrag(dx: number, dy: number, position: number): number {
  const turn = (Math.atan2(dx, -dy) / (2 * Math.PI)) * TURN_MIN;
  return turn + Math.round((position - turn) / TURN_MIN) * TURN_MIN;
}

/** A dragged position as a value of the dial. */
export function dialSnap(position: number): number {
  return clamp(Math.round(position / DRAG_STEP_MIN) * DRAG_STEP_MIN);
}

/** Minutes for a pointer at (dx, dy) from the centre, y down, coming from `previous`. */
export function minutesFromPoint(dx: number, dy: number, previous: number): number {
  return dialSnap(dialDrag(dx, dy, previous));
}

/** New value for a keyboard key, or null when the key does not move the dial. */
export function dialKey(key: string, minutes: number): number | null {
  if (key === 'Home') return STUDY_MIN_MIN;
  if (key === 'End') return STUDY_MAX_MIN;
  const deltas: Record<string, number> = {
    ArrowLeft: -1,
    ArrowDown: -1,
    ArrowRight: 1,
    ArrowUp: 1,
    PageDown: -DRAG_STEP_MIN,
    PageUp: DRAG_STEP_MIN,
  };
  const delta = deltas[key];
  return delta === undefined ? null : clamp(minutes + delta);
}

/** How much to shrink something of size `actual` so it fits in `available`. Never enlarges. */
export function fitScale(available: number, actual: number): number {
  if (available <= 0 || actual <= 0) return 1;
  return Math.min(1, available / actual);
}
