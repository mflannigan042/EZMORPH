/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MIN_SIDE, WHOLE, boxOf, dragBox, flipBox, gripAt, parseBox, turnBox, type CropBox, type Grip } from './cropBox.ts';

const near = (a: CropBox, b: CropBox) => (['x', 'y', 'w', 'h'] as const).forEach((k) => assert.ok(Math.abs(a[k] - b[k]) < 1e-9, `${k}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`));
const BOX: CropBox = { x: 0.2, y: 0.3, w: 0.4, h: 0.4 };
const GRIPS: Grip[] = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => ({ x, y }) as Grip));

test('any corner or edge resizes, and the opposite side stays put', () => {
  near(dragBox(BOX, { x: 1, y: 1 }, 0.1, 0.2, null), { x: 0.2, y: 0.3, w: 0.5, h: 0.6 });
  near(dragBox(BOX, { x: -1, y: -1 }, -0.1, 0.1, null), { x: 0.1, y: 0.4, w: 0.5, h: 0.3 });
  near(dragBox(BOX, { x: 1, y: 0 }, 0.1, 0.9, null), { x: 0.2, y: 0.3, w: 0.5, h: 0.4 });
  near(dragBox(BOX, { x: 0, y: -1 }, 0.9, -0.1, null), { x: 0.2, y: 0.2, w: 0.4, h: 0.5 });
});

test('dragging the middle moves the box and stops at the edge of the photo', () => {
  near(dragBox(BOX, { x: 0, y: 0 }, 0.1, -0.1, null), { ...BOX, x: 0.3, y: 0.2 });
  near(dragBox(BOX, { x: 0, y: 0 }, 5, -5, null), { ...BOX, x: 0.6, y: 0 });
});

test('no drag leaves the photo, turns inside out or shrinks to nothing, with or without a fixed shape', () => {
  for (const grip of GRIPS) {
    for (const shape of [null, 0.5, 1, 2.5]) {
      const from = shape ? { x: 0.3, y: 0.3, w: 0.2 * Math.min(1, shape), h: (0.2 * Math.min(1, shape)) / shape } : BOX;
      for (const dx of [-3, -0.2, 0, 0.13, 3]) {
        for (const dy of [-3, -0.13, 0, 0.2, 3]) {
          const b = dragBox(from, grip, dx, dy, shape);
          const at = JSON.stringify({ grip, shape, dx, dy, b });
          assert.ok(b.x >= -1e-9 && b.y >= -1e-9 && b.x + b.w <= 1 + 1e-9 && b.y + b.h <= 1 + 1e-9, at);
          assert.ok(b.w > 0.01 && b.h > 0.01, at);
          if (!shape) assert.ok(b.w >= MIN_SIDE - 1e-9 && b.h >= MIN_SIDE - 1e-9, at);
          if (shape) assert.ok(Math.abs(b.w / b.h - shape) < 1e-6, at);
        }
      }
    }
  }
});

test('a finger finds corners, edges and the middle, and nothing outside', () => {
  const at = (x: number, y: number) => gripAt(x, y, { x: 0.25, y: 0.25, w: 0.5, h: 0.5 }, 400, 400);
  assert.deepEqual(at(100, 100), { x: -1, y: -1 });
  assert.deepEqual(at(310, 295), { x: 1, y: 1 });
  assert.deepEqual(at(200, 90), { x: 0, y: -1 });
  assert.deepEqual(at(200, 200), { x: 0, y: 0 });
  assert.equal(at(20, 200), null);
  assert.deepEqual(gripAt(200, 200, { x: 0.45, y: 0.45, w: 0.1, h: 0.1 }, 400, 400), { x: 0, y: 0 }, 'a small box can still be moved');
});

test('a shape becomes the largest box that fits, placed by the sliders', () => {
  near(boxOf(4000, 3000, null, 0, 0), WHOLE);
  near(boxOf(4000, 3000, 1, 0, 0), { x: 0.125, y: 0, w: 0.75, h: 1 });
  near(boxOf(4000, 3000, 1, 100, 0), { x: 0.25, y: 0, w: 0.75, h: 1 });
  near(boxOf(4000, 3000, BOX, 100, 100), BOX);
});

test('turning and flipping keep the box on the same part of the photo', () => {
  near(turnBox({ x: 0, y: 0, w: 0.3, h: 0.1 }, 90), { x: 0.9, y: 0, w: 0.1, h: 0.3 });
  near(turnBox(turnBox(BOX, 90), -90), BOX);
  near([1, 2, 3, 4].reduce((b) => turnBox(b, 90), BOX), BOX);
  near(flipBox(BOX, 'h'), { ...BOX, x: 0.4 });
  near(flipBox(flipBox(BOX, 'v'), 'v'), BOX);
});

test('a damaged saved box is dropped or brought back inside the photo', () => {
  assert.equal(parseBox(null), null);
  assert.equal(parseBox({ x: 0, y: 0, w: 'a', h: 1 }), null);
  assert.equal(parseBox({ x: 0, y: NaN, w: 1, h: 1 }), null);
  near(parseBox({ x: 0.9, y: -1, w: 0.5, h: 0 })!, { x: 0.5, y: 0, w: 0.5, h: MIN_SIDE });
});
