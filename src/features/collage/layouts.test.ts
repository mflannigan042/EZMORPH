/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LAYOUTS, cellRects, layoutsFor, pickLayout } from './layouts.ts';

const EPS = 1e-9;

test('there are at least 25 layouts, with unique ids', () => {
  assert.ok(LAYOUTS.length >= 25, `only ${LAYOUTS.length}`);
  assert.equal(new Set(LAYOUTS.map((l) => l.id)).size, LAYOUTS.length);
});

test('every count from 2 to 9 has a layout and 2 to 6 have at least three', () => {
  for (let n = 2; n <= 9; n++) {
    const found = layoutsFor(n).length;
    assert.ok(found >= (n <= 6 ? 3 : 1), `count ${n} has ${found}`);
  }
  assert.deepEqual(layoutsFor(1), []);
  assert.deepEqual(layoutsFor(10), []);
});

test('every layout tiles the canvas exactly: inside 0..1, areas sum to 1, no overlaps', () => {
  for (const l of LAYOUTS) {
    assert.equal(l.cells.length, l.count, l.id);
    let area = 0;
    for (const c of l.cells) {
      assert.ok(c.w > 0 && c.h > 0, `${l.id} has an empty cell`);
      assert.ok(c.x >= -EPS && c.y >= -EPS && c.x + c.w <= 1 + EPS && c.y + c.h <= 1 + EPS, `${l.id} leaves the canvas`);
      area += c.w * c.h;
    }
    assert.ok(Math.abs(area - 1) < EPS, `${l.id} covers ${area}`);
    for (let i = 0; i < l.cells.length; i++) {
      for (let j = i + 1; j < l.cells.length; j++) {
        const a = l.cells[i];
        const b = l.cells[j];
        const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        assert.ok(!(w > 0 && h > 0) || w * h < EPS, `${l.id} cells ${i} and ${j} overlap`);
      }
    }
  }
});

test('cellRects insets a canvas edge by the margin and an inner edge by half the gap', () => {
  const side = layoutsFor(2).find((l) => l.cells[0].w === 0.5 && l.cells[0].h === 1);
  assert.ok(side, 'a left/right layout for two photos');
  const [a, b] = cellRects(side, 1000, 1000, 20, 40);
  assert.deepEqual(a, { x: 40, y: 40, w: 450, h: 920 });
  assert.deepEqual(b, { x: 510, y: 40, w: 450, h: 920 });
  assert.equal(b.x - (a.x + a.w), 20, 'the photos are one gap apart');
});

test('with no gap and no margin the cells are the layout scaled to the canvas', () => {
  for (const l of LAYOUTS) {
    const rects = cellRects(l, 1080, 1350, 0, 0);
    rects.forEach((r, i) => {
      assert.ok(Math.abs(r.x - l.cells[i].x * 1080) < 1e-6 && Math.abs(r.h - l.cells[i].h * 1350) < 1e-6, l.id);
    });
  }
});

test('a margin larger than a cell never gives a negative size', () => {
  for (const l of LAYOUTS) {
    for (const r of cellRects(l, 100, 100, 90, 90)) assert.ok(r.w >= 0 && r.h >= 0, l.id);
  }
});

test('pickLayout keeps a layout that fits the count and otherwise falls back to the first one', () => {
  const four = layoutsFor(4)[1];
  assert.equal(pickLayout(four.id, 4).id, four.id);
  assert.equal(pickLayout(four.id, 3).count, 3);
  assert.equal(pickLayout(four.id, 3).id, layoutsFor(3)[0].id);
  assert.equal(pickLayout(null, 5).count, 5);
  assert.equal(pickLayout('no-such-layout', 6).id, layoutsFor(6)[0].id);
});

test('pickLayout stays inside 2 to 9 photos', () => {
  assert.equal(pickLayout(null, 1).count, 2);
  assert.equal(pickLayout(null, 12).count, 9);
});
