/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PHOTO_SHAPES, photoShapeBounds, photoShapePath } from './photoShapes.ts';

const cell = { x: 10, y: 20, w: 80, h: 40 };

test('non-rectangular, non-oval masks stay proportional in wide cells', () => {
  for (const shape of ['square', 'circle', 'triangle', 'star', 'heart', 'octagon', 'hexagon'] as const) {
    assert.deepEqual(photoShapeBounds(shape, cell), { x: 30, y: 20, w: 40, h: 40 }, shape);
  }
  assert.deepEqual(photoShapeBounds('oval', cell), cell);
  assert.deepEqual(photoShapeBounds('rectangle', cell), cell);
});

test('all requested photo shapes produce closed SVG paths', () => {
  for (const shape of PHOTO_SHAPES) {
    const path = photoShapePath(shape.id, cell, 8);
    assert.ok(path.startsWith('M'), `${shape.id} starts with a move`);
    assert.ok(path.endsWith('Z'), `${shape.id} closes its mask`);
    assert.ok(!path.includes('NaN'), `${shape.id} has finite coordinates`);
  }
});

test('rectangle corner radius is clamped to half the cell height', () => {
  const path = photoShapePath('rectangle', cell, 80);
  assert.ok(path.includes('A20 20'));
});
