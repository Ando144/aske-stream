export const NEW_WEB_URL = 'https://aske-stream.pages.dev';

// Stored hashed: the old hostname contains part of the owner's email and this repo is public.
// An exact match also keeps the notice off other people's own servers, also on workers.dev.
const OLD_HOST_SHA256 = 'dc63e99d98b248b77409d527f8be47ae7249922b3f57c11e9173e8dbc2f59064';

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function isOldAddress(
  hostname: string,
  oldHostHash: string = OLD_HOST_SHA256,
): Promise<boolean> {
  if (!hostname.endsWith('.workers.dev')) return false;
  return (await sha256Hex(hostname)) === oldHostHash;
}
