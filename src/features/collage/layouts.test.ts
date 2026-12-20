/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LAYOUTS, cellAt, cellRects, layoutName, layoutsFor, pickLayout } from './layouts.ts';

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

const nameOf = (id: string) => layoutName(LAYOUTS.find((l) => l.id === id)!);

test('layouts are named by their grid', () => {
  assert.equal(nameOf('side2'), '2 side by side');
  assert.equal(nameOf('stack2'), '2 stacked');
  assert.equal(nameOf('grid2x2'), '2 by 2');
  assert.equal(nameOf('grid3x3'), '3 by 3');
  assert.equal(nameOf('grid2x3'), '3 across, 2 down');
  assert.equal(nameOf('mosaic2-3'), '2 over 3');
  assert.equal(nameOf('hero3-left'), '1 large and 2 small, large one on the left');
  assert.equal(nameOf('hero3-top'), '1 large and 2 small, large one at the top');
});

test('no two layouts for the same photo count share a name', () => {
  for (let n = 2; n <= 9; n++) {
    const names = layoutsFor(n).map(layoutName);
    assert.equal(new Set(names).size, names.length, `count ${n}: ${names.join(' | ')}`);
  }
});

test('the layouts include the wide-right pair, the wide-bottom trio and the pyramid', () => {
  assert.equal(nameOf('side2-wide-right'), '1 large and 1 small, large one on the right');
  assert.equal(nameOf('mosaic2-1'), '2 over 1');
  assert.equal(nameOf('pyramid6'), '1 over 2 over 3');
});

test('cellAt finds the cell under a point, and -1 in a gap or outside', () => {
  const side = layoutsFor(2).find((l) => l.id === 'side2')!;
  const r = cellRects(side, 200, 100, 10, 0);
  assert.equal(cellAt(r, 20, 50), 0);
  assert.equal(cellAt(r, 180, 50), 1);
  assert.equal(cellAt(r, 100, 50), -1, 'in the gap');
  assert.equal(cellAt(r, 500, 50), -1, 'outside');
});
