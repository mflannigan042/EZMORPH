/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { slideAt, slideFit, slideOf } from './slideView.ts';

test('a slide is as big as a single photo would be, however many there are', () => {
  assert.deepEqual(slideFit(0.8, { w: 700, h: 700 }, 720), { w: 560, h: 700, inset: 80 });
  const wide = slideFit(16 / 9, { w: 380, h: 500 }, 390);
  assert.ok(wide.w === 380 && Math.abs(wide.h - 213.75) < 0.01 && wide.inset === 5);
});

test('scrolling and spots on the strip name the right slide', () => {
  assert.deepEqual([0, 279, 281, 1120, 9999].map((x) => slideAt(x, 560, 3)), [0, 0, 1, 2, 2]);
  assert.equal(slideAt(100, 0, 3), 0);
  assert.deepEqual([0, 0.32, 0.34, 0.5, 1].map((s) => slideOf(s, 3)), [0, 0, 1, 1, 2]);
});
