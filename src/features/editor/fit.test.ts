/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { croppedSize, fitLayout, panFromDrag, pinchZoom } from './fit.ts';

const base = { ow: 1000, oh: 500, width: 1000, height: 1000, pad: 0, fit: 'contain' as const, zoom: 1, panX: 0, panY: 0 };

test('No crop centres the whole photo and has nothing to pan', () => {
  const l = fitLayout(base);
  assert.deepEqual([l.s, l.dw, l.dh, l.dx, l.dy], [1, 1000, 500, 0, 250]);
  assert.deepEqual([l.overflowX, l.overflowY], [0, 0]);
});

test('Fill frame covers the frame and can pan sideways only', () => {
  const l = fitLayout({ ...base, fit: 'cover' });
  assert.deepEqual([l.dw, l.dh, l.dx, l.dy], [2000, 1000, -500, 0]);
  assert.deepEqual([l.overflowX, l.overflowY], [500, 0]);
});

test('pan runs from one edge of the photo to the other and never shows empty space', () => {
  const left = fitLayout({ ...base, fit: 'cover', panX: -1, panY: 1 });
  const right = fitLayout({ ...base, fit: 'cover', panX: 1 });
  assert.equal(left.dx, -1000, 'right edge of the photo meets the frame');
  assert.equal(left.dx + left.dw, 1000);
  assert.equal(right.dx, 0, 'left edge of the photo meets the frame');
  assert.equal(left.dy, 0, 'no vertical overflow, so vertical pan does nothing');
});

test('with a border the photo still covers the padded area at the pan limits', () => {
  const l = fitLayout({ ...base, fit: 'cover', pad: 100, panX: 1 });
  assert.equal(l.dx, 100);
  const r = fitLayout({ ...base, fit: 'cover', pad: 100, panX: -1 });
  assert.equal(r.dx + r.dw, 900);
});

test('zooming in on No crop makes the overflowing side pannable', () => {
  const l = fitLayout({ ...base, zoom: 2, panX: 1 });
  assert.equal(l.dw, 2000);
  assert.equal(l.overflowX, 500);
  assert.equal(l.dx, 0);
  assert.equal(l.overflowY, 0, '1000 high fits the 1000 frame');
});

test('zooming out leaves everything centred whatever the pan was', () => {
  const l = fitLayout({ ...base, fit: 'cover', zoom: 0.5, panX: 1 });
  assert.equal(l.overflowX, 0);
  assert.deepEqual([l.dx, l.dy], [0, 250]);
});

test('a drag moves the photo by the same distance and stops at the edges', () => {
  assert.equal(panFromDrag(0, 100, 500), 0.2);
  assert.equal(panFromDrag(0.5, -100, 500), 0.3);
  assert.equal(panFromDrag(0.9, 500, 500), 1);
  assert.equal(panFromDrag(-0.9, -500, 500), -1);
  assert.equal(panFromDrag(0.4, 100, 0), 0, 'nothing to pan');
});

test('pinch scales zoom by how far the fingers moved and stays within 50% to 200%', () => {
  assert.equal(pinchZoom(1, 100, 150), 1.5);
  assert.equal(pinchZoom(1.5, 100, 400), 2);
  assert.equal(pinchZoom(1, 100, 10), 0.5);
  assert.equal(pinchZoom(1, 0, 50), 1, 'fingers on the same point: no change');
});

test('the cropped photo size follows rotation and crop ratio', () => {
  assert.deepEqual(croppedSize(4000, 3000, 0, null), { w: 4000, h: 3000 });
  assert.deepEqual(croppedSize(4000, 3000, 90, null), { w: 3000, h: 4000 });
  assert.deepEqual(croppedSize(4000, 3000, 0, 1), { w: 3000, h: 3000 });
  assert.deepEqual(croppedSize(3000, 4000, 0, 1), { w: 3000, h: 3000 });
  assert.deepEqual(croppedSize(4000, 3000, 270, 16 / 9), { w: 3000, h: 3000 * 9 / 16 });
});

test('Stretch pulls the photo to the exact frame, with a different scale on each axis', () => {
  const l = fitLayout({ ...base, fit: 'stretch' });
  assert.deepEqual([l.sx, l.sy], [1, 2]);
  assert.deepEqual([l.dw, l.dh, l.dx, l.dy], [1000, 1000, 0, 0]);
  assert.deepEqual([l.overflowX, l.overflowY], [0, 0]);
});

test('Stretch leaves the border band clear and still zooms and pans', () => {
  const l = fitLayout({ ...base, fit: 'stretch', pad: 100 });
  assert.deepEqual([l.dw, l.dh, l.dx, l.dy], [800, 800, 100, 100]);
  const zoomed = fitLayout({ ...base, fit: 'stretch', zoom: 1.5, panX: 1 });
  assert.equal(zoomed.dw, 1500);
  assert.equal(zoomed.overflowX, 250);
  assert.equal(zoomed.dx, -250 + 250);
});

test('Other fits keep the same scale on both axes', () => {
  for (const fit of ['contain', 'cover'] as const) {
    const l = fitLayout({ ...base, fit });
    assert.equal(l.sx, l.sy);
    assert.equal(l.s, l.sx);
  }
});

test('slack lets a photo that fits be moved, and leaves an overflowing one alone', () => {
  const base = { ow: 100, oh: 100, width: 200, height: 200, pad: 0, fit: 'contain', zoom: 1, panX: 1, panY: 0 } as const;
  assert.equal(fitLayout(base).dx, 0);
  assert.equal(fitLayout({ ...base, slack: 0.3 }).dx, 60);
  assert.equal(fitLayout({ ...base, zoom: 2, slack: 0.1 }).overflowX, 100);
});

test('on a shape a photo grows to fill it, but only so far', () => {
  const frame = { width: 900, height: 900, pad: 0, fit: 'contain', zoom: 1, panX: 0, panY: 0 } as const;
  assert.equal(fitLayout({ ...frame, ow: 1200, oh: 900 }).dh, 675);
  assert.equal(fitLayout({ ...frame, ow: 1200, oh: 900, fill: 1.8 }).dh, 900);
  assert.equal(Math.round(fitLayout({ ...frame, ow: 4000, oh: 1000, fill: 1.8 }).dh), 405);
});
