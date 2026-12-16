import { describe, expect, it } from 'vitest';
import { nextPlayable, type Cursor } from '../src/player/playable';

const cursor = (over: Partial<Cursor> = {}): Cursor => ({
  currentId: 'b',
  index: 1,
  fromQueue: false,
  queue: [],
  context: ['a', 'b', 'c', 'd'],
  repeat: 'off',
  ...over,
});
const only =
  (...ids: string[]) =>
  (id: string) =>
    ids.includes(id);
const keep = { includeCurrent: true };
const skip = { includeCurrent: false };

describe('nextPlayable', () => {
  it('keeps the current song when it can play', () => {
    expect(nextPlayable(cursor(), only('b'), keep)).toEqual({
      currentId: 'b',
      index: 1,
      queue: [],
      fromQueue: false,
    });
  });

  it('prefers the queue and only takes out the song that plays', () => {
    const c = cursor({ queue: ['x', 'y', 'z'] });
    expect(nextPlayable(c, only('y', 'z', 'c'), skip)).toEqual({
      currentId: 'y',
      index: 1,
      queue: ['x', 'z'],
      fromQueue: true,
    });
  });

  it('goes on with the list after the cursor', () => {
    const c = cursor({ queue: ['x'] });
    expect(nextPlayable(c, only('a', 'd'), skip)).toEqual({
      currentId: 'd',
      index: 3,
      queue: ['x'],
      fromQueue: false,
    });
  });

  it('does not wrap without repeat all', () => {
    expect(nextPlayable(cursor(), only('a'), skip)).toBeNull();
    expect(nextPlayable(cursor({ repeat: 'one' }), only('a'), skip)).toBeNull();
  });

  it('wraps once with repeat all, without coming back to the current position', () => {
    const c = cursor({ repeat: 'all' });
    expect(nextPlayable(c, only('a'), skip)?.index).toBe(0);
    expect(nextPlayable(c, only('b'), skip)).toBeNull();
  });

  it('may wrap onto the list position when the current song came from the queue', () => {
    const c = cursor({ currentId: 'q', fromQueue: true, repeat: 'all' });
    expect(nextPlayable(c, only('b'), skip)).toMatchObject({ currentId: 'b', index: 1 });
  });

  it('visits every position at most once', () => {
    const seen: string[] = [];
    const c = cursor({ repeat: 'all', queue: ['x', 'y'] });
    nextPlayable(c, (id) => (seen.push(id), false), keep);
    expect(seen).toEqual(['b', 'x', 'y', 'c', 'd', 'a']);
  });

  it('does not mutate its input', () => {
    const c = cursor({ queue: ['x', 'y'] });
    nextPlayable(c, only('y'), skip);
    expect(c).toEqual(cursor({ queue: ['x', 'y'] }));
  });

  it('returns null for an empty player', () => {
    const c = cursor({ currentId: null, context: [], index: 0, repeat: 'all' });
    expect(nextPlayable(c, () => true, keep)).toBeNull();
  });
});
