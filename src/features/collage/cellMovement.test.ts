/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clampOffset, drawOrder, moveCell, moveLayer, offsetAt, placeOf, placeRect, topCellAt } from './cellMovement.ts';

const cells = [
  { id: 'photo-a', image: 'A' },
  { id: 'empty-cell', image: null },
  { id: 'photo-b', image: 'B' },
];

test('moving to an occupied cell swaps the photos without mutating the source array', () => {
  const moved = moveCell(cells, 'photo-a', 'photo-b');
  assert.deepEqual(moved.map((cell) => cell.image), ['B', null, 'A']);
  assert.deepEqual(cells.map((cell) => cell.image), ['A', null, 'B']);
  assert.notEqual(moved, cells);
});

test('moving to an empty cell leaves the source cell empty', () => {
  const moved = moveCell(cells, 'photo-a', 'empty-cell');
  assert.deepEqual(moved.map((cell) => cell.image), [null, 'A', 'B']);
});

test('unknown or unchanged cell ids are no-ops', () => {
  assert.equal(moveCell(cells, 'photo-a', 'photo-a'), cells);
  assert.equal(moveCell(cells, 'missing', 'photo-a'), cells);
});

test('a picture steps through the stack and stops at both ends', () => {
  const stack: { id: string; layer?: number }[] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(drawOrder(stack), [0, 1, 2]);
  const up = moveLayer(stack, 'a', 1);
  assert.deepEqual(drawOrder(up), [1, 0, 2]);
  assert.deepEqual(drawOrder(moveLayer(up, 'a', 1)), [1, 2, 0]);
  assert.equal(moveLayer(stack, 'a', -1), stack);
  assert.equal(moveLayer(stack, 'c', 1), stack);
  // A picture added later lands on top of the stacked ones.
  assert.deepEqual(drawOrder([...up, { id: 'd' }]), [1, 0, 2, 3]);
});

test('a moved picture is found where it is now, topmost first, and stays on the canvas', () => {
  const cell = { x: 0, y: 0, w: 50, h: 100 };
  const rects = [placeRect(cell, { x: 0.25 }, 100, 100), { x: 50, y: 0, w: 50, h: 100 }];
  assert.equal(rects[0].x, 25);
  assert.equal(topCellAt(rects, [0, 1], 60, 50), 1);
  assert.equal(topCellAt(rects, [1, 0], 60, 50), 0);
  assert.equal(topCellAt(rects, [0, 1], 10, 50), -1);
  assert.deepEqual(clampOffset(cell, -5, 5, 100, 100), { x: -0.25, y: 0.5 });
});

test('a slider position turns into an offset and back', () => {
  const rect = { x: 100, y: 0, w: 200, h: 400 };
  assert.deepEqual(placeOf(rect, {}, 1000, 800), { x: 20, y: 25 });
  const x = offsetAt(70, rect.x, rect.w, 1000);
  assert.equal(Math.round(placeOf(rect, { x }, 1000, 800).x), 70);
  // Both ends of the slider are allowed places.
  for (const p of [0, 100]) {
    const at = offsetAt(p, rect.y, rect.h, 800);
    assert.ok(Math.abs(clampOffset(rect, 0, at, 1000, 800).y - at) < 1e-9);
  }
});
