import { describe, expect, it } from 'vitest';
import { deviceLinkText, parseDeviceLinkText } from '@aske/shared/deviceLink';
import { pairingLink } from '@aske/shared/pairing';
import { createLinkKeys, openPairingEnvelope, sealPairingLink } from '../src/lib/deviceLink';

const ID = 'a1'.repeat(16);
const LINK = pairingLink('https://music.example.workers.dev', 'ABCD2345');

describe('device link encryption', () => {
  it('opens what the phone sealed with the browser public key', async () => {
    const keys = await createLinkKeys();
    const envelope = await sealPairingLink(keys.publicKey, ID, LINK);
    expect(await openPairingEnvelope(keys.privateKey, ID, envelope)).toEqual({
      baseUrl: 'https://music.example.workers.dev',
      code: 'ABCD2345',
    });
  });

  it('fits the Hub envelope limit', async () => {
    const keys = await createLinkKeys();
    expect((await sealPairingLink(keys.publicKey, ID, LINK)).length).toBeLessThan(1024);
  });

  it('refuses another browser, another mailbox or a tampered envelope', async () => {
    const keys = await createLinkKeys();
    const other = await createLinkKeys();
    const envelope = await sealPairingLink(keys.publicKey, ID, LINK);
    expect(await openPairingEnvelope(other.privateKey, ID, envelope)).toBeNull();
    expect(await openPairingEnvelope(keys.privateKey, 'b2'.repeat(16), envelope)).toBeNull();
    const tampered = envelope.slice(0, -2) + (envelope.endsWith('AA') ? 'BB' : 'AA');
    expect(await openPairingEnvelope(keys.privateKey, ID, tampered)).toBeNull();
    expect(await openPairingEnvelope(keys.privateKey, ID, 'garbage')).toBeNull();
  });

  it('refuses a payload that is not a safe pairing link', async () => {
    const keys = await createLinkKeys();
    const envelope = await sealPairingLink(
      keys.publicKey,
      ID,
      'http://evil.example/#code=ABCD2345',
    );
    expect(await openPairingEnvelope(keys.privateKey, ID, envelope)).toBeNull();
  });
});

describe('device link QR text', () => {
  it('round-trips and rejects anything else', async () => {
    const { publicKey } = await createLinkKeys();
    const text = deviceLinkText({ id: ID, publicKey });
    expect(parseDeviceLinkText(text)).toEqual({ id: ID, publicKey });
    expect(parseDeviceLinkText(`${text}:x`)).toBeNull();
    expect(parseDeviceLinkText('https://x.test/#code=ABCD2345')).toBeNull();
    expect(parseDeviceLinkText(`aske-link:${ID}:short`)).toBeNull();
  });
});
