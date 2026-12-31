import { AskeNative } from '../native/askeNative';
import { isNative } from '../native/platform';

const REVOKE_DELAY_MS = 30_000;
const CHUNK = 0x8000;

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  // In pieces: one call with every byte as an argument overflows the stack.
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

function download(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
}

/** Opens the share menu with a PNG, or downloads it where there is none. Closing it is no error. */
export async function shareImage(
  blob: Blob,
  fileName: string,
): Promise<'shared' | 'downloaded' | 'dismissed'> {
  if (isNative) {
    await AskeNative.shareImage({ base64: await toBase64(blob), fileName });
    return 'shared';
  }
  const files = [new File([blob], fileName, { type: 'image/png' })];
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return 'shared';
    } catch (err) {
      if ((err as { name?: string }).name === 'AbortError') return 'dismissed';
      console.error('Could not share the picture, downloading it instead', err);
    }
  }
  download(blob, fileName);
  return 'downloaded';
}
