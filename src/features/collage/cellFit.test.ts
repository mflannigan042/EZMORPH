/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fitLayout } from '../editor/fit.ts';

// The collage places each photo in its cell with the editor's Fill frame maths. These pin the cases that matter to a cell.
const cell = (ow: number, oh: number, width: number, height: number, zoom = 1, panX = 0, panY = 0) =>
  fitLayout({ ow, oh, width, height, pad: 0, fit: 'cover', zoom, panX, panY });

test('a photo is scaled to cover its cell and centred by default', () => {
  const wide = cell(400, 200, 100, 100);
  assert.deepEqual([wide.dx, wide.dy, wide.dw, wide.dh], [-50, 0, 200, 100]);
  const tall = cell(200, 400, 100, 50);
  assert.deepEqual([tall.dx, tall.dy, tall.dw, tall.dh], [0, -75, 100, 200]);
});

test('zoom enlarges the photo and pan moves it to its edges', () => {
  const z = cell(100, 100, 100, 100, 2);
  assert.deepEqual([z.dx, z.dy, z.dw, z.dh], [-50, -50, 200, 200]);
  assert.equal(cell(100, 100, 100, 100, 2, 1, 1).dx, 0, 'pan 1 puts the photo’s left edge at the cell’s');
  assert.equal(cell(100, 100, 100, 100, 2, -1, -1).dx, -100, 'pan -1 puts its right edge at the cell’s');
});

test('the photo always covers the cell, whatever the pan', () => {
  for (const p of [-5, -1, 0, 1, 5]) {
    const r = cell(300, 200, 120, 90, 1.5, p, p);
    assert.ok(r.dx <= 1e-9 && r.dy <= 1e-9 && r.dx + r.dw >= 120 - 1e-9 && r.dy + r.dh >= 90 - 1e-9, `pan ${p}`);
  }
});
