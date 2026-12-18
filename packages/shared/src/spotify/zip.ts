import { EXPORTIFY_LIMITS } from './csv';

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

export class ZipError extends Error {
  constructor(readonly reason: 'not_zip' | 'unsupported' | 'too_big' | 'too_many') {
    super(reason);
    this.name = 'ZipError';
  }
}

type Limits = { [K in keyof typeof EXPORTIFY_LIMITS]: number };

interface DirectoryEntry {
  name: string;
  flags: number;
  method: number;
  compressedSize: number;
  size: number;
  localOffset: number;
}

const END_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const END_SIZE = 22;
const CENTRAL_SIZE = 46;
const LOCAL_SIZE = 30;
const COMMENT_MAX = 0xffff;
const ZIP64_16 = 0xffff;
const ZIP64_32 = 0xffffffff;

export function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

function findEnd(view: DataView): number {
  const lowest = Math.max(0, view.byteLength - END_SIZE - COMMENT_MAX - 1);
  for (let at = view.byteLength - END_SIZE; at >= lowest; at--) {
    if (view.getUint32(at, true) === END_SIGNATURE) return at;
  }
  throw new ZipError('not_zip');
}

function readDirectory(bytes: Uint8Array, view: DataView, maxEntries: number): DirectoryEntry[] {
  const end = findEnd(view);
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  if (count === ZIP64_16 || at === ZIP64_32) throw new ZipError('unsupported');
  if (count > maxEntries) throw new ZipError('too_many');
  const entries: DirectoryEntry[] = [];
  for (let i = 0; i < count; i++) {
    if (at + CENTRAL_SIZE > end || view.getUint32(at, true) !== CENTRAL_SIGNATURE) {
      throw new ZipError('not_zip');
    }
    const nameEnd = at + CENTRAL_SIZE + view.getUint16(at + 28, true);
    if (nameEnd > end) throw new ZipError('not_zip');
    entries.push({
      name: decodeUtf8(bytes.subarray(at + CENTRAL_SIZE, nameEnd)),
      flags: view.getUint16(at + 8, true),
      method: view.getUint16(at + 10, true),
      compressedSize: view.getUint32(at + 20, true),
      size: view.getUint32(at + 24, true),
      localOffset: view.getUint32(at + 42, true),
    });
    at = nameEnd + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  rejectOverlaps(entries);
  return entries;
}

/** Entries sharing or overlapping their data are how a zip bomb reuses one payload many times. */
function rejectOverlaps(entries: DirectoryEntry[]): void {
  const sorted = [...entries].sort((a, b) => a.localOffset - b.localOffset);
  for (let i = 1; i < sorted.length; i++) {
    const previous = sorted[i - 1]!;
    if (sorted[i]!.localOffset < previous.localOffset + LOCAL_SIZE + previous.compressedSize) {
      throw new ZipError('not_zip');
    }
  }
}

function isWantedName(name: string): boolean {
  if (!/\.csv$/i.test(name) || /^([/\\]|[a-z]:)/i.test(name)) return false;
  const segments = name.split(/[/\\]/);
  return !segments.includes('..') && !segments.includes('__MACOSX');
}

function compressedData(bytes: Uint8Array, view: DataView, entry: DirectoryEntry): Uint8Array {
  const at = entry.localOffset;
  if (at + LOCAL_SIZE > bytes.length || view.getUint32(at, true) !== LOCAL_SIGNATURE) {
    throw new ZipError('not_zip');
  }
  const start = at + LOCAL_SIZE + view.getUint16(at + 26, true) + view.getUint16(at + 28, true);
  if (start + entry.compressedSize > bytes.length) throw new ZipError('not_zip');
  return bytes.subarray(start, start + entry.compressedSize);
}

async function nextChunk(reader: ReadableStreamDefaultReader<Uint8Array>) {
  try {
    return await reader.read();
  } catch (error) {
    // DecompressionStream rejects with a TypeError when the deflate data is corrupt.
    if (error instanceof TypeError) throw new ZipError('not_zip');
    throw error;
  }
}

/** Inflates while counting, so a zip bomb is cut off before it fills memory. */
async function inflate(data: Uint8Array, maxBytes: number): Promise<Uint8Array> {
  const reader = new Blob([data as Uint8Array<ArrayBuffer>])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'))
    .getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await nextChunk(reader);
    if (done) break;
    total += value.length;
    if (total > maxBytes) {
      await reader.cancel();
      throw new ZipError('too_big');
    }
    chunks.push(value as Uint8Array<ArrayBuffer>);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

async function readEntry(
  bytes: Uint8Array,
  view: DataView,
  entry: DirectoryEntry,
  maxBytes: number,
): Promise<Uint8Array> {
  const sizes = [entry.size, entry.compressedSize, entry.localOffset];
  if (entry.flags & 1 || sizes.includes(ZIP64_32)) throw new ZipError('unsupported');
  if (entry.method !== 0 && entry.method !== 8) throw new ZipError('unsupported');
  if (entry.size > maxBytes) throw new ZipError('too_big');
  const data = compressedData(bytes, view, entry);
  if (entry.method === 8) return inflate(data, maxBytes);
  if (data.length > maxBytes) throw new ZipError('too_big');
  return data.slice();
}

export async function readZip(
  bytes: Uint8Array,
  limits?: Partial<typeof EXPORTIFY_LIMITS>,
): Promise<ZipEntry[]> {
  const max: Limits = { ...EXPORTIFY_LIMITS, ...limits };
  if (bytes.length > max.fileMaxBytes) throw new ZipError('too_big');
  if (bytes.length < END_SIZE) throw new ZipError('not_zip');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entries: ZipEntry[] = [];
  let remaining = max.zipTotalMaxBytes;
  for (const entry of readDirectory(bytes, view, max.zipMaxEntries)) {
    if (!isWantedName(entry.name)) continue;
    const data = await readEntry(bytes, view, entry, Math.min(max.zipEntryMaxBytes, remaining));
    remaining -= data.length;
    entries.push({ name: entry.name, data });
  }
  return entries;
}
