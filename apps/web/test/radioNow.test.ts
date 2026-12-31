import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRadioNow } from '../src/player/radioNow';

type Answer = { supported: boolean; title: string | null } | null;

function setup() {
  const world = { dataSaver: false, hidden: false, titles: [] as [string, string | null][] };
  const read = vi.fn<(url: string) => Promise<Answer>>(async (url) => ({
    supported: true,
    title: `song of ${url}`,
  }));
  const now = createRadioNow({
    read,
    dataSaver: () => world.dataSaver,
    hidden: () => world.hidden,
    publish: (key, title) => void world.titles.push([key, title]),
  });
  return { world, read, now, last: () => world.titles.at(-1) };
}

const seconds = (s: number) => vi.advanceTimersByTimeAsync(s * 1000);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('what the station is playing', () => {
  it('asks when it sounds and every 30 s, or 60 s hidden', async () => {
    const s = setup();
    s.now.play('a', 'u');
    await seconds(0);
    expect(s.last()).toEqual(['a', 'song of u']);
    s.now.play('a', 'u'); // sounding again after buffering
    await seconds(30);
    expect(s.read).toHaveBeenCalledTimes(2);
    s.world.hidden = true;
    await seconds(30);
    expect(s.read).toHaveBeenCalledTimes(3);
    await seconds(30);
    expect(s.read).toHaveBeenCalledTimes(3);
    await seconds(30);
    expect(s.read).toHaveBeenCalledTimes(4);
  });

  it('does not ask with data saver on', async () => {
    const s = setup();
    s.world.dataSaver = true;
    s.now.play('a', 'u');
    await seconds(90);
    expect(s.read).not.toHaveBeenCalled();
    s.world.dataSaver = false;
    await seconds(30);
    expect(s.read).toHaveBeenCalledTimes(1);
  });

  it('clears the title when it stops', async () => {
    const s = setup();
    s.now.play('a', 'u');
    await seconds(0);
    s.now.stop();
    expect(s.last()).toEqual(['a', null]);
    await seconds(90);
    expect(s.read).toHaveBeenCalledTimes(1);
  });

  it('never puts a late answer on another station', async () => {
    const s = setup();
    let answer: (a: Answer) => void = () => undefined;
    s.read.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    s.now.play('a', 'u');
    s.now.play('b', 'v');
    await seconds(0);
    answer({ supported: true, title: 'late' });
    await seconds(0);
    expect(s.world.titles).not.toContainEqual(['b', 'late']);
    expect(s.world.titles).not.toContainEqual(['a', 'late']);
    expect(s.last()).toEqual(['b', 'song of v']);
  });

  it.each<[string, Answer, number]>([
    ['without support', { supported: false, title: null }, 1],
    ['after 3 failures in a row', null, 3],
  ])('stops asking %s until the station is put on again', async (_name, answer, reads) => {
    const s = setup();
    s.read.mockResolvedValue(answer);
    s.now.play('a', 'u');
    await seconds(300);
    expect(s.read).toHaveBeenCalledTimes(reads);
    s.now.stop();
    s.now.play('a', 'u');
    await seconds(60);
    expect(s.read).toHaveBeenCalledTimes(reads);
    s.now.forget();
    s.now.play('a', 'u');
    await seconds(0);
    expect(s.read).toHaveBeenCalledTimes(reads + 1);
  });
});
