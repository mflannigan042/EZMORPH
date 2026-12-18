import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAX_ENLARGEABLE_MP, factorsFor, scaleOf } from './upscale.ts';

test('only factors whose result fits 17 megapixels are offered', () => {
  assert.deepEqual(factorsFor(1000, 1000), ['x2', 'x3', 'x4']);
  assert.deepEqual(factorsFor(1300, 1300), ['x2', 'x3']);
  assert.deepEqual(factorsFor(2000, 2000), ['x2']);
  assert.deepEqual(factorsFor(3000, 2000), []);
});

test('sizes that are not whole positive numbers get no factors', () => {
  assert.deepEqual(factorsFor(0, 100), []);
  assert.deepEqual(factorsFor(10.5, 10), []);
  assert.deepEqual(factorsFor(Number.NaN, 10), []);
});

test('scale and the largest enlargeable photo', () => {
  assert.equal(scaleOf('x3'), 3);
  assert.equal(MAX_ENLARGEABLE_MP, 4.25);
});
