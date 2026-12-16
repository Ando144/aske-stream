import { AskeNative } from '../native/askeNative';
import { isNative } from '../native/platform';

export interface DeliveredFile {
  where: 'downloads' | 'shared' | 'browser';
  fileName: string;
}

export const EXPORT_MAX_CHARS = 2_000_000;

// Some browsers read the blob URL asynchronously after the click.
const REVOKE_DELAY_MS = 60_000;

interface TextFile {
  fileName: string;
  mimeType: string;
  text: string;
}

function downloadInBrowser({ fileName, mimeType, text }: TextFile): DeliveredFile {
  const url = URL.createObjectURL(new Blob([text], { type: `${mimeType};charset=utf-8` }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
  }
  return { where: 'browser', fileName };
}

/** Android: AskeNative.saveTextFile. Web: blob download. Throws on failure (the caller shows the error). */
export async function deliverTextFile(file: TextFile): Promise<DeliveredFile> {
  if (file.text.length > EXPORT_MAX_CHARS) throw new Error('too_big');
  return isNative ? AskeNative.saveTextFile(file) : downloadInBrowser(file);
}
