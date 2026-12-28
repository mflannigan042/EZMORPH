/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { shapeBox } from '../background/shape.ts';
import { FRAME_STYLES, frameClip, frameShapes } from './frames.ts';
import { THEMED_FRAMES } from './themedFrames.ts';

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

test('themed borders have their own ids and colors, stay near the border and match at every size', () => {
  const ids = [...FRAME_STYLES, ...THEMED_FRAMES].map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const { id } of THEMED_FRAMES) {
    const big = frameShapes(id, W, H, PAD);
    const small = frameShapes(id, W / 4, H / 4, PAD / 4);
    assert.ok(big.length > 1, `${id} draws too little`);
    assert.equal(small.length, big.length, `${id} changes shape count with size`);
    big.forEach((s, i) => {
      assert.ok(s.color, `${id} shape ${i} has no color`);
      assert.ok(/^M/.test(s.d), `${id} shape ${i} draws nothing`);
      assert.ok(!/NaN|Infinity|undefined/.test(s.d), `${id} has a bad number`);
      assert.equal(small[i].d.match(/[A-Z]/g)?.length, s.d.match(/[A-Z]/g)?.length, `${id} draws a different picture at a smaller size`);
      for (const n of s.d.match(/-?\d+(\.\d+)?/g)!.map(Number)) assert.ok(n >= -2 * PAD && n <= H + 2 * PAD, `${id} has a stray number ${n}`);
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

test('with a background shape every border follows its outline, and is the same picture at every size', () => {
  for (const shape of ['circle', 'square', 'triangle', 'star', 'heart'] as const) {
    const box = shapeBox(shape, W, H);
    for (const { id } of [...FRAME_STYLES, ...THEMED_FRAMES]) {
      const big = frameShapes(id, W, H, PAD, shape);
      const small = frameShapes(id, W / 4, H / 4, PAD / 4, shape);
      assert.ok(big.length > 0, `${id} draws nothing on ${shape}`);
      assert.equal(small.length, big.length, `${id} changes shape count with size on ${shape}`);
      big.forEach((s, i) => {
        assert.ok(/^M/.test(s.d) && !/NaN|Infinity|undefined/.test(s.d), `${id} has a bad path on ${shape}`);
        assert.equal(small[i].d.match(/[A-Z]/g)?.length, s.d.match(/[A-Z]/g)?.length, `${id} differs at a smaller size on ${shape}`);
      });
      const clip = frameClip(id, W, H, PAD, shape)!;
      const ns = clip.match(/-?\d+(\.\d+)?/g)!.map(Number);
      ns.forEach((n, i) => {
        const [from, size] = i % 2 ? [box.y, box.h] : [box.x, box.w];
        assert.ok(n >= from - 0.1 && n <= from + size + 0.1, `${id} may draw outside ${shape}`);
      });
    }
  }
});

test('without a background shape borders go round the canvas as before', () => {
  assert.equal(frameClip('brick', W, H, PAD, 'full'), null);
  assert.deepEqual(frameShapes('brick', W, H, PAD, 'full'), frameShapes('brick', W, H, PAD));
});
