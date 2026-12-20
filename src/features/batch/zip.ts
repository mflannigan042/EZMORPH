// shortcut: no ZIP64, so at most 65,535 files and 4 GB in all; Batch stops at 50 photos.

const TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const UTF8_NAMES = 0x0800;

/** DOS date and time, which is what a zip stores (2-second steps, years from 1980). */
export function dosStamp(d: Date): { time: number; date: number } {
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    date: (Math.max(0, d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

const TOO_MUCH = 'Too much data for one zip.';

/**
 * A zip as a run of parts to join in order, with every file stored as it is (no compression, which images
 * don't gain from) and UTF-8 names. Each file's bytes come from `data()` only when its turn arrives, so a
 * caller that moves each part somewhere (a Blob) never holds all the files at once.
 */
export function* makeZipParts(
  files: { name: string; data: () => Uint8Array }[],
  now: Date = new Date(),
): Generator<Uint8Array> {
  if (files.length > 0xffff) throw new Error('Too many files for one zip.');
  const { time, date } = dosStamp(now);
  const entries: { name: Uint8Array; crc: number; size: number; offset: number }[] = [];
  let p = 0;

  for (const f of files) {
    const data = f.data();
    const name = new TextEncoder().encode(f.name);
    const crc = crc32(data);
    const head = new Uint8Array(30 + name.length);
    const v = new DataView(head.buffer);
    v.setUint32(0, 0x04034b50, true);
    v.setUint16(4, 20, true); // version needed
    v.setUint16(6, UTF8_NAMES, true);
    v.setUint16(8, 0, true); // stored
    v.setUint16(10, time, true);
    v.setUint16(12, date, true);
    v.setUint32(14, crc, true);
    v.setUint32(18, data.length, true);
    v.setUint32(22, data.length, true);
    v.setUint16(26, name.length, true);
    head.set(name, 30);
    entries.push({ name, crc, size: data.length, offset: p });
    p += head.length + data.length;
    if (p > 0xffffffff) throw new Error(TOO_MUCH);
    yield head;
    yield data;
  }

  const centralSize = entries.reduce((n, e) => n + 46 + e.name.length, 0);
  if (p + centralSize + 22 > 0xffffffff) throw new Error(TOO_MUCH);
  const tail = new Uint8Array(centralSize + 22);
  const v = new DataView(tail.buffer);
  let q = 0;
  for (const e of entries) {
    v.setUint32(q, 0x02014b50, true);
    v.setUint16(q + 4, 20, true); // version made by
    v.setUint16(q + 6, 20, true);
    v.setUint16(q + 8, UTF8_NAMES, true);
    v.setUint16(q + 10, 0, true);
    v.setUint16(q + 12, time, true);
    v.setUint16(q + 14, date, true);
    v.setUint32(q + 16, e.crc, true);
    v.setUint32(q + 20, e.size, true);
    v.setUint32(q + 24, e.size, true);
    v.setUint16(q + 28, e.name.length, true);
    v.setUint32(q + 42, e.offset, true);
    tail.set(e.name, q + 46);
    q += 46 + e.name.length;
  }
  v.setUint32(q, 0x06054b50, true);
  v.setUint16(q + 8, entries.length, true);
  v.setUint16(q + 10, entries.length, true);
  v.setUint32(q + 12, centralSize, true);
  v.setUint32(q + 16, p, true);
  yield tail;
}

/** The whole zip as one array, for small inputs. */
export function makeZip(files: { name: string; data: Uint8Array }[], now: Date = new Date()): Uint8Array {
  const parts = [...makeZipParts(files.map((f) => ({ name: f.name, data: () => f.data })), now)];
  const out = new Uint8Array(parts.reduce((n, x) => n + x.length, 0));
  let p = 0;
  for (const part of parts) {
    out.set(part, p);
    p += part.length;
  }
  return out;
}
