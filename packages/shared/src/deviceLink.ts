/**
 * "Connect from my phone": a browser shows a QR with a one-time mailbox id and its public key;
 * the phone, already on Cloudflare, drops an encrypted pairing code in that mailbox. The Hub only
 * ever holds the encrypted envelope.
 */
export const DEVICE_LINK = {
  idLength: 32,
  ttlMs: 5 * 60 * 1000,
  envelopeMaxChars: 1024,
  /** Raw uncompressed P-256 point (65 bytes) as base64url. */
  publicKeyChars: 87,
} as const;

const QR_PREFIX = 'aske-link:';
const ID_PATTERN = new RegExp(`^[0-9a-f]{${DEVICE_LINK.idLength}}$`);
const KEY_PATTERN = new RegExp(`^[A-Za-z0-9_-]{${DEVICE_LINK.publicKeyChars}}$`);
const ENVELOPE_PATTERN = new RegExp(`^[A-Za-z0-9_-]{1,${DEVICE_LINK.envelopeMaxChars}}$`);

export interface DeviceLinkRequest {
  id: string;
  publicKey: string;
}

export interface CreatedDeviceLink {
  id: string;
  expiresAt: number;
}

export type DeviceLinkStatus = { status: 'waiting' } | { status: 'ready'; envelope: string };

/** What the phone sends, once decrypted. */
export interface DeviceLinkPayload {
  baseUrl: string;
  code: string;
}

export const isDeviceLinkId = (value: unknown): value is string =>
  typeof value === 'string' && ID_PATTERN.test(value);

export const isDeviceLinkEnvelope = (value: unknown): value is string =>
  typeof value === 'string' && ENVELOPE_PATTERN.test(value);

export function deviceLinkText({ id, publicKey }: DeviceLinkRequest): string {
  return `${QR_PREFIX}${id}:${publicKey}`;
}

/** Null unless the text is a QR made by {@link deviceLinkText}. */
export function parseDeviceLinkText(text: string): DeviceLinkRequest | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith(QR_PREFIX)) return null;
  const [id, publicKey, ...rest] = trimmed.slice(QR_PREFIX.length).split(':');
  if (rest.length > 0 || !isDeviceLinkId(id) || !publicKey || !KEY_PATTERN.test(publicKey)) {
    return null;
  }
  return { id, publicKey };
}
