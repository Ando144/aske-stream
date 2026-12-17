import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { isOldAddress } from '../src/lib/movedAddress';

const host = 'aske-stream.someone.workers.dev';
const hash = createHash('sha256').update(host).digest('hex');

describe('isOldAddress', () => {
  it('matches the exact old host', async () => {
    expect(await isOldAddress(host, hash)).toBe(true);
  });

  it('ignores other people’s servers on workers.dev', async () => {
    expect(await isOldAddress('aske-stream.friend.workers.dev', hash)).toBe(false);
  });

  it('ignores the new address, localhost and the Android app', async () => {
    expect(await isOldAddress('aske-stream.pages.dev')).toBe(false);
    expect(await isOldAddress('localhost')).toBe(false);
  });
});
