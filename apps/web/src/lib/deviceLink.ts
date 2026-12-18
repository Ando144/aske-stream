import { parsePairingLink } from '@aske/shared/pairing';

/**
 * End-to-end encryption for "connect from my phone": the browser keeps a private key, the phone
 * seals the pairing link with the browser's public key (ECDH P-256 + AES-GCM) and the Hub only
 * relays the result. The mailbox id is bound to the envelope so it cannot be replayed elsewhere.
 */
const CURVE = { name: 'ECDH', namedCurve: 'P-256' } as const;
const IV_BYTES = 12;
const PUBLIC_KEY_BYTES = 65;

export interface LinkKeys {
  /** Raw public key as base64url, the one that goes in the QR. */
  publicKey: string;
  privateKey: CryptoKey;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const padded = text
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(text.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function sharedKey(privateKey: CryptoKey, publicRaw: Uint8Array<ArrayBuffer>) {
  const publicKey = await crypto.subtle.importKey('raw', publicRaw, CURVE, false, []);
  return crypto.subtle.deriveKey(
    { name: 'ECDH', public: publicKey },
    privateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function createLinkKeys(): Promise<LinkKeys> {
  const pair = await crypto.subtle.generateKey(CURVE, false, ['deriveKey']);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  return { publicKey: toBase64Url(raw), privateKey: pair.privateKey };
}

/** Phone side: encrypts a pairing link for the browser that showed `publicKey`. */
export async function sealPairingLink(
  publicKey: string,
  mailboxId: string,
  link: string,
): Promise<string> {
  const ephemeral = await crypto.subtle.generateKey(CURVE, false, ['deriveKey']);
  const key = await sharedKey(ephemeral.privateKey, fromBase64Url(publicKey));
  const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(IV_BYTES)));
  const sealed = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(mailboxId) },
    key,
    new TextEncoder().encode(link),
  );
  const ephemeralRaw = new Uint8Array(await crypto.subtle.exportKey('raw', ephemeral.publicKey));
  const out = new Uint8Array(PUBLIC_KEY_BYTES + IV_BYTES + sealed.byteLength);
  out.set(ephemeralRaw, 0);
  out.set(iv, PUBLIC_KEY_BYTES);
  out.set(new Uint8Array(sealed), PUBLIC_KEY_BYTES + IV_BYTES);
  return toBase64Url(out);
}

/** Browser side: the address and code the phone sent, or null if anything about it is off. */
export async function openPairingEnvelope(
  privateKey: CryptoKey,
  mailboxId: string,
  envelope: string,
): Promise<{ baseUrl: string; code: string } | null> {
  try {
    const bytes = fromBase64Url(envelope);
    const key = await sharedKey(privateKey, bytes.slice(0, PUBLIC_KEY_BYTES));
    const iv = bytes.slice(PUBLIC_KEY_BYTES, PUBLIC_KEY_BYTES + IV_BYTES);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(mailboxId) },
      key,
      bytes.slice(PUBLIC_KEY_BYTES + IV_BYTES),
    );
    return parsePairingLink(new TextDecoder().decode(plain));
  } catch {
    return null;
  }
}
