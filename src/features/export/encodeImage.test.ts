/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { encodeImage, encodeImageAsync, flattenForFormat } from './encodeImage.ts';
import type { ExportFormat } from '../editor/exportFormat.ts';

/** Fake encoder: 30 bytes per quality point, so a file shrinks as quality drops. */
function fake() {
  const calls: [ExportFormat, number][] = [];
  const encodeAt = (format: ExportFormat, quality: number) => {
    calls.push([format, quality]);
    return 'A'.repeat(quality * 40);
  };
  return { calls, encodeAt };
}

test('PNG is encoded once, losslessly, with no quality', () => {
  const { calls, encodeAt } = fake();
  const { base64, info } = encodeImage(encodeAt, { format: 'png', quality: 70, maxKB: 1 });
  assert.deepEqual(calls, [['png', 100]]);
  assert.equal(base64.length, 4000);
  assert.deepEqual(info, { bytes: 3000, quality: null, fullBytes: null, missed: null });
});

test('JPG without a limit uses the given quality and reports the full-quality size', () => {
  const { encodeAt } = fake();
  const { base64, info } = encodeImage(encodeAt, { format: 'jpg', quality: 80, maxKB: null });
  assert.equal(base64.length, 3200);
  assert.deepEqual(info, { bytes: 2400, quality: 80, fullBytes: 3000, missed: null });
});

test('JPG at quality 100 has no separate full-quality size', () => {
  const { encodeAt } = fake();
  const { info } = encodeImage(encodeAt, { format: 'webp', quality: 100, maxKB: null });
  assert.deepEqual(info, { bytes: 3000, quality: 100, fullBytes: null, missed: null });
});

test('A limit picks the highest quality that fits', () => {
  const { encodeAt } = fake();
  // 2 KB = 2048 bytes; 30 bytes per point from 92 stepping down by 8 first fits at 68 (2040).
  const { info } = encodeImage(encodeAt, { format: 'jpg', quality: 92, maxKB: 2 });
  assert.equal(info.quality, 68);
  assert.equal(info.bytes, 2040);
  assert.equal(info.fullBytes, 3000);
  assert.equal(info.missed, null);
});

test('A limit that cannot be met uses the lowest quality and says so', () => {
  const { encodeAt } = fake();
  const { info } = encodeImage(encodeAt, { format: 'jpg', quality: 92, maxKB: 1 });
  assert.equal(info.quality, 40);
  assert.match(info.missed ?? '', /^Could not get under 1 KB at this size\./);
  assert.match(info.missed ?? '', /The smallest was 1\.2 KB\./);
});

test('Each quality is encoded once even when it is read twice', () => {
  const { calls, encodeAt } = fake();
  encodeImage(encodeAt, { format: 'jpg', quality: 100, maxKB: 4 });
  assert.deepEqual(calls, [['jpg', 100]]);
});

test('The cancelable encode gives the same files and sizes as the plain one', async () => {
  for (const settings of [
    { format: 'png', quality: 70, maxKB: 1 },
    { format: 'jpg', quality: 80, maxKB: null },
    { format: 'webp', quality: 100, maxKB: null },
    { format: 'jpg', quality: 92, maxKB: 2 },
    { format: 'jpg', quality: 92, maxKB: 1 },
  ] as const) {
    const plain = fake();
    const later = fake();
    assert.deepEqual(await encodeImageAsync(later.encodeAt, settings), encodeImage(plain.encodeAt, settings));
    assert.deepEqual(later.calls, plain.calls);
  }
});

test('The cancelable encode checks in before every encode attempt and stops when asked', async () => {
  let checks = 0;
  const { calls, encodeAt } = fake();
  // quality 92 down by 8 until 2 KB fits at 68, then the full-quality size: attempts at 92, 84, 76, 68, then 100.
  await encodeImageAsync(encodeAt, { format: 'jpg', quality: 92, maxKB: 2 }, async () => void checks++);
  assert.equal(checks, calls.length + 1, 'one check before the search, one before each attempt, one before the 100 encode');
  const stopped = fake();
  let n = 0;
  await assert.rejects(
    encodeImageAsync(stopped.encodeAt, { format: 'jpg', quality: 92, maxKB: 1 }, async () => {
      if (++n === 3) throw new Error('canceled');
    }),
    /canceled/,
  );
  assert.ok(stopped.calls.length < 4, 'no encodes after the cancel');
});

test('An encoder that returns nothing is a failure, not a 0-byte file', async () => {
  const empty = () => '';
  assert.throws(() => encodeImage(empty, { format: 'jpg', quality: 90, maxKB: null }), /returned nothing/);
  assert.throws(() => encodeImage(empty, { format: 'png', quality: 90, maxKB: null }), /returned nothing/);
  await assert.rejects(encodeImageAsync(empty, { format: 'webp', quality: 90, maxKB: 100 }), /returned nothing/);
});

test('A transparent background is drawn on white for JPG only', () => {
  const st = { background: 'transparent', color: '#123456', zoom: 1 };
  assert.deepEqual(flattenForFormat(st, 'jpg'), { background: 'color', color: '#FFFFFF', zoom: 1 });
  assert.equal(flattenForFormat(st, 'png'), st);
  assert.equal(flattenForFormat(st, 'webp'), st);
  const solid = { background: 'blur', color: '#123456' };
  assert.equal(flattenForFormat(solid, 'jpg'), solid);
  const shaped = { ...solid, bgShape: 'heart' };
  assert.deepEqual(flattenForFormat(shaped, 'jpg'), { ...shaped, matte: '#FFFFFF' });
  assert.equal(flattenForFormat(shaped, 'png'), shaped);
  // A light background would vanish into a white surround.
  const pale = { ...shaped, background: 'color', color: '#FFFFFF' };
  assert.deepEqual(flattenForFormat(pale, 'jpg'), { ...pale, matte: '#0C1318' });
});
