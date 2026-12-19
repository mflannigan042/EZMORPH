/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { encodeImage } from './encodeImage.ts';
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
