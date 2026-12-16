import { loadValue, savePref } from '../lib/storage';

const KEY = 'telemetry-key';
const KEY_RE = /^[0-9a-f]{64}$/;

export function readInstallKey(): string | null {
  const saved = loadValue<unknown>(KEY, null);
  return typeof saved === 'string' && KEY_RE.test(saved) ? saved : null;
}

export function getOrCreateInstallKey(): string {
  const saved = readInstallKey();
  if (saved) return saved;
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const key = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  savePref(KEY, key);
  // Without the key on disk, what we send could never be deleted later.
  if (readInstallKey() !== key) throw new Error('The telemetry key could not be saved');
  return key;
}

export function forgetInstallKey(): void {
  savePref(KEY, null);
}
