/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { crc32, dosStamp, makeZip, makeZipParts } from './zip.ts';

const enc = new TextEncoder();
const dec = new TextDecoder();

type Entry = { name: string; data: Uint8Array; crc: number; flags: number; method: number };

/** Reads a zip back through its central directory, the way an unzip tool does. */
function readZip(zip: Uint8Array) {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const eocd = zip.byteLength - 22;
  assert.equal(v.getUint32(eocd, true), 0x06054b50, 'ends with an end-of-central-directory record');
  const count = v.getUint16(eocd + 10, true);
  const cdSize = v.getUint32(eocd + 12, true);
  const cdOffset = v.getUint32(eocd + 16, true);
  assert.equal(cdOffset + cdSize, eocd, 'central directory sits right before the end record');
  const entries: Entry[] = [];
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    assert.equal(v.getUint32(p, true), 0x02014b50);
    const flags = v.getUint16(p + 8, true);
    const method = v.getUint16(p + 10, true);
    const crc = v.getUint32(p + 16, true);
    const packed = v.getUint32(p + 20, true);
    const size = v.getUint32(p + 24, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(zip.subarray(p + 46, p + 46 + nameLen));
    assert.equal(packed, size, 'stored, not compressed');
    assert.equal(v.getUint32(local, true), 0x04034b50, 'local header where the directory says');
    const lNameLen = v.getUint16(local + 26, true);
    const lExtraLen = v.getUint16(local + 28, true);
    assert.equal(dec.decode(zip.subarray(local + 30, local + 30 + lNameLen)), name);
    assert.equal(v.getUint32(local + 14, true), crc, 'local and central crc agree');
    const start = local + 30 + lNameLen + lExtraLen;
    entries.push({ name, data: zip.subarray(start, start + size), crc, flags, method });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return { count, entries };
}

test('crc32 of the standard check string and of nothing', () => {
  assert.equal(crc32(enc.encode('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0);
});

test('A zip of two files starts with a local header and lists both', () => {
  const a = enc.encode('hello');
  const b = new Uint8Array([0, 1, 2, 255, 254]);
  const zip = makeZip([
    { name: 'a.txt', data: a },
    { name: 'b.bin', data: b },
  ]);
  assert.deepEqual([...zip.subarray(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
  const { count, entries } = readZip(zip);
  assert.equal(count, 2);
  assert.deepEqual(entries.map((e) => e.name), ['a.txt', 'b.bin']);
  assert.deepEqual(entries.map((e) => e.data.length), [a.length, b.length]);
  assert.deepEqual([...entries[0].data], [...a]);
  assert.deepEqual([...entries[1].data], [...b]);
  assert.deepEqual(entries.map((e) => e.crc), [crc32(a), crc32(b)]);
  assert.ok(entries.every((e) => e.method === 0));
});

test('Unicode names are UTF-8 with the language flag set', () => {
  const name = 'café 写真.jpg';
  const { entries } = readZip(makeZip([{ name, data: enc.encode('x') }]));
  assert.equal(entries[0].name, name);
  assert.equal(entries[0].flags & 0x0800, 0x0800);
});

test('No files still gives a valid empty zip', () => {
  const zip = makeZip([]);
  assert.equal(zip.length, 22);
  const { count } = readZip(zip);
  assert.equal(count, 0);
});

test('A file over 64 KB keeps every later offset right', () => {
  const big = new Uint8Array(70_000).map((_, i) => (i * 31) & 255);
  const small = enc.encode('after');
  const { entries } = readZip(
    makeZip([
      { name: 'big.bin', data: big },
      { name: 'small.txt', data: small },
    ]),
  );
  assert.equal(entries[0].data.length, 70_000);
  assert.deepEqual([...entries[0].data], [...big]);
  assert.deepEqual([...entries[1].data], [...small]);
  assert.equal(entries[0].crc, crc32(big));
});

test('An empty file is stored with zero length', () => {
  const { entries } = readZip(makeZip([{ name: 'empty.txt', data: new Uint8Array(0) }]));
  assert.equal(entries[0].data.length, 0);
  assert.equal(entries[0].crc, 0);
});

const join = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, x) => n + x.length, 0));
  let p = 0;
  for (const part of parts) {
    out.set(part, p);
    p += part.length;
  }
  return out;
};

test('The streamed parts join into exactly the same bytes as makeZip', () => {
  const when = new Date(2026, 11, 19, 10, 30, 0);
  const a = enc.encode('hello');
  const b = new Uint8Array(70_000).map((_, i) => (i * 7) & 255);
  const whole = makeZip(
    [
      { name: 'a.txt', data: a },
      { name: 'b.bin', data: b },
    ],
    when,
  );
  const parts = [
    ...makeZipParts(
      [
        { name: 'a.txt', data: () => a },
        { name: 'b.bin', data: () => b },
      ],
      when,
    ),
  ];
  assert.deepEqual([...join(parts)], [...whole]);
});

test('Each file is produced only when its turn comes, once, so they are never all in memory together', () => {
  const calls: string[] = [];
  const file = (name: string) => ({
    name,
    data: () => {
      calls.push(name);
      return enc.encode(name);
    },
  });
  const parts = makeZipParts([file('one'), file('two'), file('three')]);
  parts.next(); // header of the first file
  assert.deepEqual(calls, ['one']);
  parts.next(); // its data
  parts.next(); // header of the second file
  assert.deepEqual(calls, ['one', 'two']);
  Array.from(parts);
  assert.deepEqual(calls, ['one', 'two', 'three']);
});

test('The DOS date and time pack year, month, day and 2-second steps', () => {
  const { date, time } = dosStamp(new Date(2026, 11, 19, 13, 45, 31));
  assert.equal(date, ((2026 - 1980) << 9) | (12 << 5) | 19);
  assert.equal(time, (13 << 11) | (45 << 5) | 15);
});
