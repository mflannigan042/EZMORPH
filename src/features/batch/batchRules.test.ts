/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { describeBatch, outputSize } from './batchRules.ts';

test('a destination gives every photo the same exact size', () => {
  const size = { kind: 'destination', width: 1080, height: 1350 } as const;
  assert.deepEqual(outputSize(size, 4000, 3000), { width: 1080, height: 1350 });
  assert.deepEqual(outputSize(size, 10, 10), { width: 1080, height: 1350 });
});

test('keep-shape mode sets the longest side and keeps the proportions', () => {
  assert.deepEqual(outputSize({ kind: 'scale', longest: 1080 }, 4000, 3000), { width: 1080, height: 810 });
  assert.deepEqual(outputSize({ kind: 'scale', longest: 1080 }, 3000, 4000), { width: 810, height: 1080 });
  // It can scale up as well as down.
  assert.deepEqual(outputSize({ kind: 'scale', longest: 2048 }, 1024, 512), { width: 2048, height: 1024 });
});

test('keep-shape with no limit keeps the original size, up to 8192 px', () => {
  assert.deepEqual(outputSize({ kind: 'scale', longest: null }, 4000, 3000), { width: 4000, height: 3000 });
  assert.deepEqual(outputSize({ kind: 'scale', longest: null }, 16384, 8192), { width: 8192, height: 4096 });
});

test('an extreme panorama never rounds to zero', () => {
  const o = outputSize({ kind: 'scale', longest: 720 }, 20000, 10);
  assert.equal(o.width, 720);
  assert.equal(o.height, 1);
});

test('the summary says what happened', () => {
  assert.equal(describeBatch({ done: 3, failed: [], canceled: false, total: 3 }, 'in your downloads'), 'Done. 3 photos are in your downloads.');
  assert.equal(describeBatch({ done: 1, failed: [], canceled: false, total: 1 }, 'saved'), 'Done. 1 photo is saved.');
  assert.match(
    describeBatch({ done: 2, failed: [{ name: 'a.jpg', reason: 'Too big.' }, { name: 'b.jpg', reason: 'x' }], canceled: false, total: 4 }, 'saved'),
    /2 photos done, 2 didn’t work: a\.jpg and 1 more\. Too big\./,
  );
  assert.equal(describeBatch({ done: 0, failed: [], canceled: true, total: 5 }, 'saved'), 'Stopped. Nothing was saved.');
  assert.match(describeBatch({ done: 2, failed: [], canceled: true, total: 5 }, 'saved'), /^Stopped after 2 photos/);
});
