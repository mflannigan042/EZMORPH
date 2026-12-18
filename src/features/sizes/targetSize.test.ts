/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  base64Bytes,
  describeEstimate,
  describeExport,
  formatBytes,
  formatKB,
  kbToBytes,
  parseCustomKB,
  searchQuality,
  searchQualityAsync,
} from './targetSize.ts';

// Fake encoder: 1000 bytes per quality percent.
const encode = (q: number) => q * 1000;

test('keeps the starting quality when it already fits', () => {
  assert.deepEqual(searchQuality(encode, 200_000), { quality: 92, bytes: 92_000, ok: true });
});

test('steps down by 8 until it fits', () => {
  assert.deepEqual(searchQuality(encode, 70_000), { quality: 68, bytes: 68_000, ok: true });
});

test('stops at the floor and says it failed', () => {
  assert.deepEqual(searchQuality(encode, 10_000), { quality: 40, bytes: 40_000, ok: false });
});

test('never goes below the floor when a step overshoots', () => {
  const r = searchQuality(encode, 10_000, { start: 50, step: 30 });
  assert.equal(r.quality, 40);
  assert.equal(r.ok, false);
});

test('rejects nonsense limits', () => {
  assert.throws(() => searchQuality(encode, 0));
  assert.throws(() => searchQuality(encode, 10, { step: 0 }));
});

test('base64Bytes accounts for padding', () => {
  assert.equal(base64Bytes('QUJD'), 3); // "ABC"
  assert.equal(base64Bytes('QUI='), 2); // "AB"
  assert.equal(base64Bytes('QQ=='), 1); // "A"
});

test('formatBytes picks a sensible unit', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(150 * 1024), '150 KB');
  assert.equal(formatBytes(3 * 1024 * 1024), '3.00 MB');
});

test('a KB is 1,024 bytes, so 100 KB is 102,400 bytes', () => {
  assert.equal(kbToBytes(100), 102_400);
  assert.equal(kbToBytes(1024), 1_048_576);
});

test('limits read as KB, and 1,024 KB reads as 1 MB', () => {
  assert.equal(formatKB(100), '100 KB');
  assert.equal(formatKB(500), '500 KB');
  assert.equal(formatKB(1024), '1 MB');
  assert.equal(formatKB(10240), '10 MB');
});

test('a custom limit is a whole number of KB from 10 to 20,480', () => {
  assert.equal(parseCustomKB('250'), 250);
  assert.equal(parseCustomKB(' 10 '), 10);
  assert.equal(parseCustomKB('20480'), 20_480);
  for (const bad of ['', '9', '20481', '2.5', '-5', '1e3', 'abc', '100 KB', '000000']) {
    assert.equal(parseCustomKB(bad), null, bad);
  }
});

test('the export message gives the size, the quality, and what full quality would have been', () => {
  assert.equal(describeExport({ bytes: 412 * 1024, quality: 76, fullBytes: 1.9 * 1024 * 1024 }), '412 KB at quality 76. Full quality would be 1.90 MB.');
  assert.equal(describeExport({ bytes: 2048, quality: null, fullBytes: null }), '2.0 KB.');
  // No comparison when the full-quality file isn't any bigger.
  assert.equal(describeExport({ bytes: 5000, quality: 100, fullBytes: 5000 }), '4.9 KB at quality 100.');
});

test('the async search gives the same answers as the sync one', async () => {
  for (const max of [200_000, 70_000, 10_000]) {
    assert.deepEqual(await searchQualityAsync(encode, max), searchQuality(encode, max));
  }
});

test('the async search runs the hook before every attempt, and the hook can stop it', async () => {
  let calls = 0;
  await searchQualityAsync(encode, 70_000, {}, async () => {
    calls += 1;
  });
  assert.equal(calls, 4); // 92, 84, 76, 68
  let tried = 0;
  await assert.rejects(
    searchQualityAsync(
      (q) => {
        tried += 1;
        return encode(q);
      },
      10_000,
      {},
      async () => {
        if (tried === 2) throw new Error('canceled');
      },
    ),
    /canceled/,
  );
  assert.equal(tried, 2);
});

test('the size check says what would be saved and whether it fits', () => {
  const base = { width: 1080, height: 1350, slides: 1, format: 'JPG', bytes: 84 * 1024, quality: 76, fullBytes: 190 * 1024, total: 84 * 1024, limitKB: 100, missed: false };
  assert.equal(
    describeEstimate(base),
    'This would save a 1,080 × 1,350 px JPG, 84 KB at quality 76. Full quality would be 190 KB. That fits under 100 KB. Nothing was saved.',
  );
  assert.match(describeEstimate({ ...base, missed: true, bytes: 300 * 1024, total: 300 * 1024 }), /over your 100 KB limit/);
  assert.match(describeEstimate({ ...base, limitKB: null }), /Full quality would be 190 KB\. Nothing was saved\.$/);
  const carousel = describeEstimate({ ...base, slides: 3, total: 250 * 1024, limitKB: null });
  assert.match(carousel, /3 JPG files of 1,080 × 1,350 px each, 250 KB in all\. Nothing was saved\./);
});
