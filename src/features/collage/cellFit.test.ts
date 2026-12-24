/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fitLayout } from '../editor/fit.ts';

// The collage starts with each photo fully visible in its cell, using the editor's contain maths.
const cell = (ow: number, oh: number, width: number, height: number, zoom = 1, panX = 0, panY = 0) =>
  fitLayout({ ow, oh, width, height, pad: 0, fit: 'contain', zoom, panX, panY });

test('a photo fits entirely inside its cell and is centred by default', () => {
  const wide = cell(400, 200, 100, 100);
  assert.deepEqual([wide.dx, wide.dy, wide.dw, wide.dh], [0, 25, 100, 50]);
  const tall = cell(200, 400, 100, 50);
  assert.deepEqual([tall.dx, tall.dy, tall.dw, tall.dh], [37.5, 0, 25, 50]);
});

test('default zoom keeps the full photo visible for wide, tall and square images', () => {
  for (const [ow, oh, width, height] of [
    [300, 100, 120, 90],
    [100, 300, 120, 90],
    [200, 200, 120, 90],
  ]) {
    const r = cell(ow, oh, width, height);
    assert.ok(r.dx >= 0 && r.dy >= 0, `${ow}×${oh} photo starts inside the cell`);
    assert.ok(r.dx + r.dw <= width && r.dy + r.dh <= height, `${ow}×${oh} photo ends inside the cell`);
    assert.equal(r.overflowX, 0);
    assert.equal(r.overflowY, 0);
  }
});

test('zoom enlarges the photo and pan moves it to its edges', () => {
  const z = cell(100, 100, 100, 100, 2);
  assert.deepEqual([z.dx, z.dy, z.dw, z.dh], [-50, -50, 200, 200]);
  assert.equal(cell(100, 100, 100, 100, 2, 1, 1).dx, 0, 'pan 1 puts the photo’s left edge at the cell’s');
  assert.equal(cell(100, 100, 100, 100, 2, -1, -1).dx, -100, 'pan -1 puts its right edge at the cell’s');
});

test('after zooming, panning cannot expose a gap around the photo', () => {
  for (const p of [-5, -1, 0, 1, 5]) {
    const r = cell(300, 200, 120, 90, 1.5, p, p);
    assert.ok(r.dx <= 1e-9 && r.dy <= 1e-9 && r.dx + r.dw >= 120 - 1e-9 && r.dy + r.dh >= 90 - 1e-9, `pan ${p}`);
  }
});
