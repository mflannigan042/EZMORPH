/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FRAME_STYLES, frameShapes } from './frames.ts';

const W = 1080;
const H = 1350;
const PAD = 65;

test('there are exactly 20 styles, each with its own id and name', () => {
  assert.equal(FRAME_STYLES.length, 20);
  assert.equal(new Set(FRAME_STYLES.map((s) => s.id)).size, 20);
  assert.equal(new Set(FRAME_STYLES.map((s) => s.name)).size, 20);
  assert.ok(FRAME_STYLES.every((s) => s.id !== 'none' && s.name.length > 0));
});

test('no style, an unknown style or no border draws nothing', () => {
  assert.deepEqual(frameShapes('none', W, H, PAD), []);
  assert.deepEqual(frameShapes('nope', W, H, PAD), []);
  assert.deepEqual(frameShapes(FRAME_STYLES[0].id, W, H, 0), []);
});

test('every style draws something sensible: finite numbers, real widths, close to the border', () => {
  for (const { id } of FRAME_STYLES) {
    const shapes = frameShapes(id, W, H, PAD);
    assert.ok(shapes.length > 0, `${id} draws nothing`);
    for (const s of shapes) {
      assert.ok(/^M/.test(s.d), `${id} path starts with a move`);
      assert.ok(!/NaN|Infinity/.test(s.d), `${id} has a bad number`);
      if (s.mode === 'stroke') assert.ok((s.width ?? 0) > 0, `${id} stroke has no width`);
      // Every coordinate stays within a border's width of the canvas, so nothing lands far off the picture.
      for (const n of s.d.match(/-?\d+(\.\d+)?/g)!.map(Number)) {
        assert.ok(n >= -2 * PAD && n <= H + 2 * PAD, `${id} has a stray number ${n}`);
      }
    }
  }
});

test('styles scale with the border, so preview and export match', () => {
  for (const { id } of FRAME_STYLES) {
    const small = frameShapes(id, W / 4, H / 4, PAD / 4);
    const big = frameShapes(id, W, H, PAD);
    assert.equal(small.length, big.length, `${id} changes shape count with size`);
    small.forEach((s, i) => {
      assert.ok(Math.abs((s.width ?? 0) * 4 - (big[i].width ?? 0)) < 0.5, `${id} line width does not scale`);
    });
  }
});

test('the hairline sits inside the border band, not over the photo', () => {
  const [shape] = frameShapes('hairline', W, H, PAD);
  // "M left top H right V bottom H left Z"
  const [left, top, right, bottom] = shape.d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  assert.ok(left > 0 && left < PAD && top > 0 && top < PAD, 'top-left corner is in the band');
  assert.ok(right > W - PAD && right < W && bottom > H - PAD && bottom < H, 'bottom-right corner is in the band');
});
