import { describe, expect, it } from 'vitest';
import { decodeUtf8, readZip, ZipError } from '../src/spotify/zip';

interface Fixture {
  name: string;
  text: string;
  method?: number;
  flags?: number;
  declaredSize?: number;
}

const encoder = new TextEncoder();

async function deflate(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function header(size: number, fields: [offset: number, value: number, bytes: 2 | 4][]): Uint8Array {
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  for (const [offset, value, bytes] of fields) {
    if (bytes === 2) view.setUint16(offset, value, true);
    else view.setUint32(offset, value, true);
  }
  return out;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** Minimal zip writer for fixtures (CRC left at zero: the reader does not check it). */
async function makeZip(files: Fixture[]): Promise<Uint8Array> {
  const local: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const raw = encoder.encode(file.text);
    const method = file.method ?? 0;
    const data = method === 8 ? await deflate(raw) : raw;
    const size = file.declaredSize ?? raw.length;
    const flags = file.flags ?? 0;
    const head = header(30, [
      [0, 0x04034b50, 4],
      [6, flags, 2],
      [8, method, 2],
      [18, data.length, 4],
      [22, size, 4],
      [26, name.length, 2],
    ]);
    local.push(head, name, data);
    central.push(
      header(46, [
        [0, 0x02014b50, 4],
        [8, flags, 2],
        [10, method, 2],
        [20, data.length, 4],
        [24, size, 4],
        [28, name.length, 2],
        [42, offset, 4],
      ]),
      name,
    );
    offset += 30 + name.length + data.length;
  }
  const directory = concat(central);
  const end = header(22, [
    [0, 0x06054b50, 4],
    [8, files.length, 2],
    [10, files.length, 2],
    [12, directory.length, 4],
    [16, offset, 4],
  ]);
  return concat([...local, directory, end]);
}

async function read(files: Fixture[], limits?: Parameters<typeof readZip>[1]) {
  const entries = await readZip(await makeZip(files), limits);
  return entries.map((e) => [e.name, decodeUtf8(e.data)]);
}

describe('readZip', () => {
  it.each([0, 8])('reads two CSV files with method %i', async (method) => {
    const files = [
      { name: 'a.csv', text: 'uno,dos\n'.repeat(50), method },
      { name: 'b.CSV', text: 'ñandú', method },
    ];
    expect(await read(files)).toEqual(files.map((f) => [f.name, f.text]));
  });

  it('skips __MACOSX, folders, other files and unsafe names', async () => {
    const names = [
      '__MACOSX/._a.csv',
      'dir/',
      'notes.txt',
      '../evil.csv',
      '/abs.csv',
      'C:\\x.csv',
      'a\\..\\b.csv',
    ];
    const files = [...names.map((name) => ({ name, text: 'x' })), { name: 'ok.csv', text: 'y' }];
    expect(await read(files)).toEqual([['ok.csv', 'y']]);
  });

  it('rejects an unsupported method', async () => {
    await expect(read([{ name: 'a.csv', text: 'x', method: 12 }])).rejects.toMatchObject({
      reason: 'unsupported',
    });
  });

  it('rejects encrypted entries', async () => {
    await expect(read([{ name: 'a.csv', text: 'x', flags: 1 }])).rejects.toMatchObject({
      reason: 'unsupported',
    });
  });

  it('rejects zip64 sizes', async () => {
    await expect(
      read([{ name: 'a.csv', text: 'x', declaredSize: 0xffffffff }]),
    ).rejects.toMatchObject({ reason: 'unsupported' });
  });

  it('rejects an entry whose declared size is over the limit', async () => {
    await expect(
      read([{ name: 'a.csv', text: 'x'.repeat(200) }], { zipEntryMaxBytes: 100 }),
    ).rejects.toMatchObject({ reason: 'too_big' });
  });

  it('cuts an entry that inflates past the limit despite a small declared size', async () => {
    await expect(
      read([{ name: 'a.csv', text: 'x'.repeat(500_000), method: 8, declaredSize: 10 }], {
        zipEntryMaxBytes: 1000,
      }),
    ).rejects.toMatchObject({ reason: 'too_big' });
  });

  it('rejects when all entries together are over the total limit', async () => {
    const files = ['a.csv', 'b.csv'].map((name) => ({ name, text: 'x'.repeat(80), method: 8 }));
    await expect(read(files, { zipTotalMaxBytes: 100 })).rejects.toMatchObject({
      reason: 'too_big',
    });
  });

  it('rejects an archive over the file limit', async () => {
    await expect(read([{ name: 'a.csv', text: 'x' }], { fileMaxBytes: 10 })).rejects.toMatchObject({
      reason: 'too_big',
    });
  });

  it('rejects too many entries', async () => {
    const files = ['a.csv', 'b.csv'].map((name) => ({ name, text: 'x' }));
    await expect(read(files, { zipMaxEntries: 1 })).rejects.toMatchObject({ reason: 'too_many' });
  });

  it.each([new Uint8Array(0), encoder.encode('definitely not a zip file, just text')])(
    'rejects bytes that are not a zip',
    async (bytes) => {
      const error = await readZip(bytes).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ZipError);
      expect(error).toMatchObject({ reason: 'not_zip' });
    },
  );

  it('rejects two entries pointing at the same offset', async () => {
    const zip = await makeZip([
      { name: 'a.csv', text: 'x'.repeat(20) },
      { name: 'b.csv', text: 'y'.repeat(20) },
    ]);
    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    const end = zip.length - 22;
    const second = view.getUint32(end + 16, true) + 46 + 'a.csv'.length;
    view.setUint32(second + 42, 0, true);
    await expect(readZip(zip)).rejects.toMatchObject({ reason: 'not_zip' });
  });

  it('rejects corrupt deflate data as not_zip', async () => {
    const zip = await makeZip([{ name: 'a.csv', text: 'hello'.repeat(100), method: 8 }]);
    zip.fill(0xff, 35, 45);
    await expect(readZip(zip)).rejects.toMatchObject({ reason: 'not_zip' });
  });
});

describe('decodeUtf8', () => {
  it('strips the BOM', () => {
    expect(decodeUtf8(encoder.encode('\ufeffhola'))).toBe('hola');
  });
});
