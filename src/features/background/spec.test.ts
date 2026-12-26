/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { blurOf, gradientColors } from './spec.ts';

test('a photo background starts blurred, a color or gradient starts clear', () => {
  assert.equal(blurOf('blur', undefined), 100);
  assert.equal(blurOf('color', undefined), 0);
  assert.equal(blurOf('gradient', 40), 40);
  assert.equal(blurOf('transparent', 80), 0);
});

test('gradient intensity runs from one color to both', () => {
  const s = { gradientFrom: '#000000', gradientTo: '#FFFFFF' };
  assert.deepEqual(gradientColors({ ...s, gradientIntensity: 0 }), ['#000000', '#000000']);
  assert.deepEqual(gradientColors({ ...s, gradientIntensity: 50 }), ['#000000', '#808080']);
  assert.deepEqual(gradientColors(s), ['#000000', '#FFFFFF']);
});
