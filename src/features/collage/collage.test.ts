/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LAYOUTS, MAX_PHOTOS, MIN_PHOTOS, cellAt, cellRects, coverRect, layoutById, layoutsFor } from './collage.ts';

const area = (cells: { w: number; h: number }[]) => cells.reduce((a, c) => a + c.w * c.h, 0);

test('there are at least 25 layouts, with unique ids, for 2 to 9 photos', () => {
  assert.ok(LAYOUTS.length >= 25, `only ${LAYOUTS.length}`);
  assert.equal(new Set(LAYOUTS.map((l) => l.id)).size, LAYOUTS.length);
  assert.equal(new Set(LAYOUTS.map((l) => l.name)).size, LAYOUTS.length);
  for (let n = MIN_PHOTOS; n <= MAX_PHOTOS; n++) assert.ok(layoutsFor(n).length >= 1, `no layout for ${n}`);
  for (const l of LAYOUTS) assert.ok(l.count >= MIN_PHOTOS && l.count <= MAX_PHOTOS, l.id);
});

test('every layout tiles the whole collage: no gaps, no overlaps', () => {
  for (const l of LAYOUTS) {
    assert.equal(l.cells.length, l.count, l.id);
    assert.ok(Math.abs(area(l.cells) - 1) < 1e-9, `${l.id} area ${area(l.cells)}`);
    for (const c of l.cells) {
      assert.ok(c.x >= -1e-9 && c.y >= -1e-9 && c.x + c.w <= 1 + 1e-9 && c.y + c.h <= 1 + 1e-9, `${l.id} outside`);
      assert.ok(c.w > 0.1 && c.h > 0.1, `${l.id} cell too small`);
    }
    for (let i = 0; i < l.cells.length; i++) {
      for (let j = i + 1; j < l.cells.length; j++) {
        const a = l.cells[i];
        const b = l.cells[j];
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        assert.ok(!(ox > 1e-9 && oy > 1e-9), `${l.id} cells ${i} and ${j} overlap`);
      }
    }
  }
});

test('gap and margin are exact in pixels', () => {
  const l = layoutById('4-grid');
  const r = cellRects(l, 1000, 1000, 20, 30);
  // Outer edges sit `margin` in from the canvas.
  assert.equal(r[0].x, 30);
  assert.equal(r[0].y, 30);
  assert.equal(r[3].x + r[3].w, 970);
  assert.equal(r[3].y + r[3].h, 970);
  // Neighbours are exactly `gap` apart.
  assert.equal(r[1].x - (r[0].x + r[0].w), 20);
  assert.equal(r[2].y - (r[0].y + r[0].h), 20);
});

test('with no gap and no margin the cells fill the canvas', () => {
  for (const l of LAYOUTS) {
    const r = cellRects(l, 1080, 1350, 0, 0);
    assert.ok(Math.abs(area(r) - 1080 * 1350) < 1e-6, l.id);
  }
});

test('a huge gap still leaves every cell at least 1 px', () => {
  for (const c of cellRects(layoutById('9-3x3'), 90, 90, 500, 500)) assert.ok(c.w >= 1 && c.h >= 1);
});

test('a photo is scaled to cover its cell, centred by default', () => {
  // A wide 400x200 photo in a square 100x100 cell: scaled to 200x100 and centred.
  assert.deepEqual(coverRect(400, 200, 100, 100), { x: -50, y: 0, w: 200, h: 100 });
  // A tall photo in a wide cell.
  assert.deepEqual(coverRect(200, 400, 100, 50), { x: 0, y: -75, w: 100, h: 200 });
});

test('zoom enlarges the photo and pan moves it to its edges', () => {
  const z = coverRect(100, 100, 100, 100, 2);
  assert.deepEqual(z, { x: -50, y: -50, w: 200, h: 200 });
  assert.equal(coverRect(100, 100, 100, 100, 2, -1, -1).x, 0);
  assert.equal(coverRect(100, 100, 100, 100, 2, 1, 1).x, -100);
  // The photo always covers the cell, whatever the pan.
  for (const p of [-5, -1, 0, 1, 5]) {
    const r = coverRect(300, 200, 120, 90, 1.5, p, p);
    assert.ok(r.x <= 1e-9 && r.y <= 1e-9 && r.x + r.w >= 120 - 1e-9 && r.y + r.h >= 90 - 1e-9);
  }
  // Zoom below 1 is treated as 1.
  assert.deepEqual(coverRect(100, 100, 100, 100, 0.2), coverRect(100, 100, 100, 100, 1));
});

test('cellAt finds the cell under a point', () => {
  const r = cellRects(layoutById('2-side'), 200, 100, 10, 0);
  assert.equal(cellAt(r, 20, 50), 0);
  assert.equal(cellAt(r, 180, 50), 1);
  assert.equal(cellAt(r, 100, 50), -1); // in the gap
  assert.equal(cellAt(r, 500, 50), -1);
});
