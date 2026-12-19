/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { capPhotos, checkSize, isHeic, isSupportedPhoto, readImageSize } from './limits.ts';

const bytes = (...n: number[]) => Uint8Array.from(n);
const text = (s: string) => [...s].map((c) => c.charCodeAt(0));
const pad = (a: number[], len: number) => [...a, ...new Array<number>(Math.max(0, len - a.length)).fill(0)];
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const l16 = (n: number) => [n & 255, (n >> 8) & 255];
const l24 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255];

test('photos up to 40 MP pass, up to 100 MP warn, above 100 MP are refused', () => {
  assert.equal(checkSize(8000, 5000).level, 'ok'); // exactly 40 MP is not over it
  assert.equal(checkSize(8000, 5001).level, 'warn');
  assert.equal(checkSize(10000, 10000).level, 'warn'); // exactly 100 MP is allowed
  const big = checkSize(12000, 9000); // 108 MP
  assert.equal(big.level, 'reject');
  assert.match('message' in big ? big.message : '', /108 megapixels/);
});

test('an unknown size is not judged', () => {
  assert.equal(checkSize(0, 0).level, 'ok');
  assert.equal(checkSize(NaN, 4000).level, 'ok');
});

test('file types are read from the type or the name', () => {
  assert.equal(isSupportedPhoto('a.jpg', 'image/jpeg'), true);
  assert.equal(isSupportedPhoto('IMG_1.HEIC', ''), true);
  assert.equal(isSupportedPhoto('image.png', ''), true);
  assert.equal(isSupportedPhoto('notes.txt', 'text/plain'), false);
  assert.equal(isSupportedPhoto('doc.pdf', 'application/pdf'), false);
  assert.equal(isHeic('IMG_1.HEIC', ''), true);
  assert.equal(isHeic('a', 'image/heif'), true);
  assert.equal(isHeic('a.jpg', 'image/jpeg'), false);
});

test('reads a PNG header', () => {
  const png = bytes(...pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...u32(13), ...text('IHDR'), ...u32(12000), ...u32(9000)], 40));
  assert.deepEqual(readImageSize(png), { width: 12000, height: 9000 });
});

test('reads a GIF header', () => {
  const gif = bytes(...pad([...text('GIF89a'), ...l16(640), ...l16(480)], 20));
  assert.deepEqual(readImageSize(gif), { width: 640, height: 480 });
});

test('reads the three WebP kinds', () => {
  const riff = (kind: string, body: number[]) => bytes(...pad([...text('RIFF'), 0, 0, 0, 0, ...text('WEBP'), ...text(kind), 0, 0, 0, 0, ...body], 40));
  assert.deepEqual(readImageSize(riff('VP8X', [0, 0, 0, 0, ...l24(4999), ...l24(2999)])), { width: 5000, height: 3000 });
  assert.deepEqual(readImageSize(riff('VP8 ', [0, 0, 0, 0x9d, 0x01, 0x2a, ...l16(1600), ...l16(900)])), { width: 1600, height: 900 });
  // VP8L packs (width - 1) in 14 bits then (height - 1) in 14 bits.
  const w = 799;
  const h = 599;
  const packed = [w & 255, ((w >> 8) & 0x3f) | ((h & 3) << 6), (h >> 2) & 255, (h >> 10) & 0x0f];
  assert.deepEqual(readImageSize(riff('VP8L', [0x2f, ...packed])), { width: 800, height: 600 });
});

test('reads a JPEG after skipping other segments', () => {
  const app0 = [0xff, 0xe0, 0x00, 0x10, ...new Array<number>(14).fill(0)]; // length 16 includes its own 2 bytes
  const sof = [0xff, 0xc0, 0x00, 0x11, 8, 0x1f, 0x40, 0x2e, 0xe0, 3]; // 8000 x 12000
  const jpg = bytes(0xff, 0xd8, ...app0, ...sof, ...new Array<number>(20).fill(0));
  assert.deepEqual(readImageSize(jpg), { width: 12000, height: 8000 });
});

test('returns null for anything it does not recognise', () => {
  assert.equal(readImageSize(bytes(1, 2, 3)), null);
  assert.equal(readImageSize(bytes(...text('this is a text file, not a photo at all'))), null);
  assert.equal(readImageSize(bytes(0xff, 0xd8, 0xff, 0xd9, 0, 0, 0, 0, 0, 0, 0, 0)), null);
});

test('capPhotos keeps the first max photos and counts the rest', () => {
  assert.deepEqual(capPhotos([1, 2, 3, 4], 3), { keep: [1, 2, 3], dropped: 1 });
  assert.deepEqual(capPhotos([], 5), { keep: [], dropped: 0 });
  assert.deepEqual(capPhotos([1, 2], 5), { keep: [1, 2], dropped: 0 });
});
