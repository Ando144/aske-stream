import { describe, expect, it } from 'vitest';
import { savedCopyOf } from '../src/lib/savedCopy';
import type { LocalTrack } from '../src/storage/types';

const song = (id: string, source: string, sourceRef: string) =>
  ({ id, source, sourceRef }) as unknown as LocalTrack;
const tracks = {
  a: song('a', 'youtube', 'vid-a'),
  b: song('b', 'file', 'vid-b'),
};

describe('savedCopyOf', () => {
  it('finds the library song of a suggestion id', () => {
    expect(savedCopyOf('sg-vid-a', tracks)?.id).toBe('a');
  });

  it('only answers for suggestion ids and YouTube songs', () => {
    expect(savedCopyOf('vid-a', tracks)).toBeUndefined();
    expect(savedCopyOf('a', tracks)).toBeUndefined();
    expect(savedCopyOf('sg-vid-b', tracks)).toBeUndefined();
    expect(savedCopyOf(null, tracks)).toBeUndefined();
    expect(savedCopyOf(undefined, tracks)).toBeUndefined();
  });

  it('sees the songs of a new library object', () => {
    expect(savedCopyOf('sg-new', tracks)).toBeUndefined();
    const after = { ...tracks, c: song('c', 'youtube', 'new') };
    expect(savedCopyOf('sg-new', after)?.id).toBe('c');
  });
});
