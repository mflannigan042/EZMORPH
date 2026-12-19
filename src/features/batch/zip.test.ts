/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { crc32, dosDateTime, safeBase, uniqueName, zipStore } from './zip.ts';

const text = (s: string) => new TextEncoder().encode(s);

test('crc32 matches the standard check values', () => {
  assert.equal(crc32(text('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0);
  assert.equal(crc32(text('The quick brown fox jumps over the lazy dog')), 0x414fa339);
});

test('dos date and time pack year, month, day and 2-second steps', () => {
  const { date, time } = dosDateTime(new Date(2026, 11, 19, 13, 45, 31));
  assert.equal(date, ((2026 - 1980) << 9) | (12 << 5) | 19);
  assert.equal(time, (13 << 11) | (45 << 5) | 15);
});

/** Reads the zip back the way an unzip tool does: end record, central directory, local headers. */
function readZip(zip: Uint8Array) {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const end = zip.length - 22;
  assert.equal(v.getUint32(end, true), 0x06054b50);
  const count = v.getUint16(end + 10, true);
  let at = v.getUint32(end + 16, true);
  const files: { name: string; data: Uint8Array; crc: number }[] = [];
  for (let i = 0; i < count; i++) {
    assert.equal(v.getUint32(at, true), 0x02014b50);
    const crc = v.getUint32(at + 16, true);
    const size = v.getUint32(at + 24, true);
    const nameLen = v.getUint16(at + 28, true);
    const local = v.getUint32(at + 42, true);
    const name = new TextDecoder().decode(zip.slice(at + 46, at + 46 + nameLen));
    assert.equal(v.getUint32(local, true), 0x04034b50);
    const lNameLen = v.getUint16(local + 26, true);
    const start = local + 30 + lNameLen;
    files.push({ name, data: zip.slice(start, start + size), crc });
    at += 46 + nameLen;
  }
  return files;
}

test('a zip reads back with the same names, bytes and checksums', () => {
  const a = new Uint8Array(5000).map((_, i) => (i * 7) & 255);
  const b = text('hello');
  const zip = zipStore([
    { name: 'a.jpg', data: a },
    { name: 'é-b.png', data: b },
    { name: 'empty.webp', data: new Uint8Array(0) },
  ]);
  const files = readZip(zip);
  assert.deepEqual(files.map((f) => f.name), ['a.jpg', 'é-b.png', 'empty.webp']);
  assert.deepEqual(files[0].data, a);
  assert.deepEqual(files[1].data, b);
  assert.equal(files[2].data.length, 0);
  for (const f of files) assert.equal(f.crc, crc32(f.data));
});

test('an empty zip is just the end record', () => {
  const zip = zipStore([]);
  assert.equal(zip.length, 22);
  assert.equal(readZip(zip).length, 0);
});

test('file names are cleaned and kept unique', () => {
  assert.equal(safeBase('IMG 0042 (1).HEIC'), 'IMG-0042-1');
  assert.equal(safeBase('C:\\photos\\Café Noël.jpeg'), 'Cafe-Noel');
  assert.equal(safeBase('...'), 'photo');
  assert.equal(safeBase('日本語.png'), 'photo');
  const used = new Set<string>();
  assert.equal(uniqueName('a.jpg', 'webp', used), 'a.webp');
  assert.equal(uniqueName('A.png', 'webp', used), 'A-2.webp');
  assert.equal(uniqueName('a.heic', 'webp', used), 'a-3.webp');
  assert.equal(uniqueName('a.jpg', 'webp', used, '-1080x1350'), 'a-1080x1350.webp');
});
